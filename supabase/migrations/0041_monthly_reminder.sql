-- 0041 (M13.4, the part OQ-13 does not touch): the monthly list reminder.
-- queue_monthly_reminders puts one outbox entry per saved list per month (unique on list id + month), on the list's reminder day in IST.
-- notify_claim (from 0040) now also handles entries that have no order.
alter table notify_outbox alter column order_id drop not null;
alter table notify_outbox add column if not exists user_id uuid;
alter table notify_outbox add column if not exists list_name text;

create or replace function public.queue_monthly_reminders(p_now timestamptz default now()) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare d date := public.ist_date(p_now); n integer;
begin
  insert into notify_outbox (kind, ref, order_id, user_id, list_name)
    select 'monthly_reminder', s.id::text || ':' || to_char(d, 'YYYY-MM'), null, s.user_id, s.name
    from saved_lists s where s.remind_day = extract(day from d)::int
    on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform public.notify_kick(); end if;
  return n;
end $$;
revoke execute on function public.queue_monthly_reminders(timestamptz) from public, anon, authenticated;

create or replace function public.notify_claim(p_limit integer default 20) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r record; o orders; out jsonb := '[]'::jsonb; who uuid; who_role text; p profiles; rname text; ch int; ord jsonb;
begin
  for r in
    with c as (select id from notify_outbox where claimed_at is null order by id limit greatest(p_limit, 1) for update skip locked)
    update notify_outbox n set claimed_at = now() from c where n.id = c.id returning n.*
  loop
    ord := null; rname := null; ch := 0; who_role := 'customer';
    if r.kind = 'monthly_reminder' then
      who := r.user_id;
    else
      select * into o from orders where id = r.order_id;
      if not found then continue; end if;
      if r.kind = 'run_assigned' then who := nullif(split_part(r.ref, ':', 2), '')::uuid; who_role := 'rider'; else who := o.user_id; end if;
      rname := case when r.kind = 'out' then (select name from profiles where id = o.rider_id) end;
      ch := case when r.kind = 'packed' then (select count(*) from order_items where order_id = o.id and line_status in ('missing', 'swapped')) else 0 end;
      ord := jsonb_build_object('id', o.id, 'kind', o.kind, 'total', coalesce(o.final_total, o.est_total), 'slot_day', o.slot_day, 'slot_part', o.slot_part);
    end if;
    select * into p from profiles where id = who;
    if not found then continue; end if;
    out := out || jsonb_build_array(jsonb_build_object('outbox_id', r.id, 'kind', r.kind, 'order', ord, 'list_name', r.list_name,
      'today', public.ist_date(), 'changes', ch, 'rider_name', rname,
      'recipients', jsonb_build_array(jsonb_build_object('user_id', who, 'role', who_role, 'lang', p.lang,
        'tokens', coalesce((select jsonb_agg(d.token order by d.token) from device_tokens d where d.user_id = who), '[]'::jsonb)))));
  end loop;
  return out;
end $$;
revoke execute on function public.notify_claim(integer) from public, anon, authenticated;

-- 08:00 IST = 02:30 UTC. Skipped where pg_cron is not installed.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('monthly-list-reminders', '30 2 * * *', 'select public.queue_monthly_reminders()');
  end if;
end $$;
