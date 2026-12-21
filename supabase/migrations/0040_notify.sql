-- 0040 (M13.1, M13.2): device tokens and the notify outbox.
--  * register_device / unregister_device: one current row per phone; a token moves to whoever logged in last.
--  * notify_outbox: one row per push-worthy event (unique), filled by triggers; the `notify` Edge Function claims rows with
--    notify_claim (service role only), so a push is sent at most once per event.

create or replace function public.register_device(p_token text, p_platform text default 'android') returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(p_token, ''));
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if t = '' then raise exception 'bad_token'; end if;
  delete from device_tokens where token = t and user_id <> uid;
  insert into device_tokens (user_id, token, platform, updated_at) values (uid, t, coalesce(nullif(btrim(p_platform), ''), 'android'), now())
    on conflict (user_id, token) do update set platform = excluded.platform, updated_at = now();
end $$;

create or replace function public.unregister_device(p_token text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  delete from device_tokens where user_id = uid and token = btrim(coalesce(p_token, ''));
end $$;

create or replace function public.drop_device_tokens(p_tokens text[]) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare n integer;
begin
  delete from device_tokens where token = any(p_tokens);
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.register_device(text, text) from public, anon;
revoke execute on function public.unregister_device(text) from public, anon;
revoke execute on function public.drop_device_tokens(text[]) from public, anon, authenticated;
grant execute on function public.register_device(text, text) to authenticated;
grant execute on function public.unregister_device(text) to authenticated;

create table if not exists notify_outbox (
  id bigserial primary key,
  kind text not null,
  ref text not null,
  order_id bigint not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  unique (kind, ref));
alter table notify_outbox enable row level security;
revoke all on notify_outbox from public, anon, authenticated;
create index if not exists notify_outbox_unclaimed on notify_outbox (id) where claimed_at is null;

-- Wakes the Edge Function. Needs Vault secrets `project_url` and `service_role_key` (OQ-42); does nothing without pg_net / vault / the secrets.
create or replace function public.notify_kick() returns void
language plpgsql volatile security definer set search_path = public as $$
declare base text; key text;
begin
  if not (exists (select 1 from pg_extension where extname = 'pg_net') and exists (select 1 from pg_extension where extname = 'supabase_vault')) then return; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = ''project_url''' into base;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = ''service_role_key''' into key;
  if base is null or key is null then return; end if;
  perform net.http_post(url := base || '/functions/v1/notify', headers := jsonb_build_object('authorization', 'Bearer ' || key), body := '{}'::jsonb);
end $$;
revoke execute on function public.notify_kick() from public, anon, authenticated;

create or replace function public.order_events_notify() returns trigger
language plpgsql volatile security definer set search_path = public as $$
begin
  if new.status in ('placed', 'packed', 'out', 'returned', 'delivered', 'priced') then
    insert into notify_outbox (kind, ref, order_id) values (new.status, new.id::text, new.order_id) on conflict do nothing;
    perform public.notify_kick();
  end if;
  return new;
end $$;
drop trigger if exists order_events_notify on order_events;
create trigger order_events_notify after insert on order_events for each row execute function public.order_events_notify();

create or replace function public.orders_run_assigned_notify() returns trigger
language plpgsql volatile security definer set search_path = public as $$
begin
  if new.rider_id is not null and new.rider_id is distinct from old.rider_id and new.status = 'billed' then
    insert into notify_outbox (kind, ref, order_id) values ('run_assigned', new.id::text || ':' || new.rider_id::text, new.id) on conflict do nothing;
    perform public.notify_kick();
  end if;
  return new;
end $$;
drop trigger if exists orders_run_assigned_notify on orders;
create trigger orders_run_assigned_notify after update of rider_id on orders for each row execute function public.orders_run_assigned_notify();

-- Claims up to p_limit unsent entries and returns, for each, the order, who to tell, their language and their tokens.
create or replace function public.notify_claim(p_limit integer default 20) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r record; o orders; out jsonb := '[]'::jsonb; who uuid; who_role text; p profiles; rname text; ch int;
begin
  for r in
    with c as (select id from notify_outbox where claimed_at is null order by id limit greatest(p_limit, 1) for update skip locked)
    update notify_outbox n set claimed_at = now() from c where n.id = c.id returning n.*
  loop
    select * into o from orders where id = r.order_id;
    if not found then continue; end if;
    if r.kind = 'run_assigned' then who := nullif(split_part(r.ref, ':', 2), '')::uuid; who_role := 'rider'; else who := o.user_id; who_role := 'customer'; end if;
    select * into p from profiles where id = who;
    if not found then continue; end if;
    rname := case when r.kind = 'out' then (select name from profiles where id = o.rider_id) end;
    ch := case when r.kind = 'packed' then (select count(*) from order_items where order_id = o.id and line_status in ('missing', 'swapped')) else 0 end;
    out := out || jsonb_build_array(jsonb_build_object('outbox_id', r.id, 'kind', r.kind,
      'order', jsonb_build_object('id', o.id, 'kind', o.kind, 'total', coalesce(o.final_total, o.est_total), 'slot_day', o.slot_day, 'slot_part', o.slot_part),
      'today', public.ist_date(), 'changes', ch, 'rider_name', rname,
      'recipients', jsonb_build_array(jsonb_build_object('user_id', who, 'role', who_role, 'lang', p.lang,
        'tokens', coalesce((select jsonb_agg(d.token order by d.token) from device_tokens d where d.user_id = who), '[]'::jsonb)))));
  end loop;
  return out;
end $$;
revoke execute on function public.notify_claim(integer) from public, anon, authenticated;
