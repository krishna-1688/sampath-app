-- 0010_record_bill (M9.5, D-007, D-009): the bill comes from the billing software; staff type its number and amount here.
alter table orders add column bill_flag boolean not null default false;
-- D-009: flag when the bill differs from the estimate by more than Rs 50 or 10% of the estimate, whichever is larger.
insert into settings (key, value) values ('bill_flag_min_diff', '50'), ('bill_flag_pct', '10') on conflict (key) do nothing;

create or replace function public.record_bill(p_order_id bigint, p_bill_no text, p_amount numeric, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); r text := public.user_role(); o orders; bn text := nullif(btrim(coalesce(p_bill_no, '')), '');
  min_diff numeric; pct numeric; flag boolean; other bigint; correcting boolean;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if r not in ('billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  correcting := o.status = 'billed';
  if correcting and r <> 'owner' then raise exception 'not_allowed' using errcode = '42501'; end if;
  if o.status not in ('packed','billed') then raise exception 'invalid_transition' using detail = o.status || ' -> billed'; end if;
  if bn is null then raise exception 'bill_no_required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then raise exception 'bad_amount'; end if;
  select id into other from orders where bill_no = bn and id <> p_order_id limit 1;
  if found then raise exception 'bill_no_taken' using detail = other::text; end if;

  select (value #>> '{}')::numeric into min_diff from settings where key = 'bill_flag_min_diff';
  select (value #>> '{}')::numeric into pct from settings where key = 'bill_flag_pct';
  flag := abs(p_amount - coalesce(o.est_total, 0)) > greatest(coalesce(min_diff, 50), coalesce(o.est_total, 0) * coalesce(pct, 10) / 100);

  update orders set bill_no = bn, final_total = p_amount, bill_flag = flag, status = 'billed' where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'billed', uid,
    case when correcting then format('bill corrected: %s / %s -> %s / %s', o.bill_no, o.final_total, bn, p_amount)
         else nullif(btrim(coalesce(p_note, '')), '') end);
  return jsonb_build_object('order_id', p_order_id, 'bill_no', bn, 'final_total', p_amount, 'flag', flag, 'corrected', correcting);
end $$;

revoke execute on function public.record_bill(bigint, text, numeric, text) from public, anon;
grant execute on function public.record_bill(bigint, text, numeric, text) to authenticated;
