-- 0012: rider run and payment, cash settlement, rider assignment, supplier delays, stock in (M12.1, M12.4, M12.5, M9.4, M4.7, M10.5 DB parts).
alter table cash_settlements add column note text;
create unique index cash_settlements_one_per_day on cash_settlements (rider_id, day);
alter table variants add column supplier_off boolean not null default false;

create or replace function public.assign_rider(p_order_id bigint, p_rider_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare o orders;
begin
  if public.user_role() not in ('billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from profiles where id = p_rider_id and role = 'rider' and not blocked) then raise exception 'not_a_rider'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.status in ('delivered','cancelled') then raise exception 'order_closed'; end if;
  update orders set rider_id = p_rider_id where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, o.status, auth.uid(), 'rider assigned');
end $$;

create or replace function public._rider_run_at(p_now timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); out jsonb;
begin
  if uid is null or public.user_role() <> 'rider' then raise exception 'not_allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'orders', coalesce(jsonb_agg(jsonb_build_object('order_id', o.id, 'status', o.status, 'village', a.village, 'landmark', a.landmark, 'km', a.km,
        'total', coalesce(o.final_total, o.est_total), 'pay_mode', o.pay_mode, 'paid_upi', o.paid_upi, 'paid_cash', o.paid_cash,
        'name', p.name, 'phone', p.phone) order by a.km nulls last, o.id), '[]'),
    'delivered', count(*) filter (where o.status = 'delivered'),
    'collected', coalesce(sum(o.paid_upi + o.paid_cash) filter (where o.status = 'delivered'), 0),
    'to_collect', coalesce(sum(coalesce(o.final_total, o.est_total)) filter (where o.status in ('billed','out')), 0)) into out
  from orders o left join addresses a on a.id = o.address_id left join profiles p on p.id = o.user_id
  where o.rider_id = uid and o.slot_day = public.ist_date(p_now) and o.status in ('billed','out','delivered','returned');
  return out;
end $$;
create or replace function public.rider_run() returns jsonb language sql stable security definer set search_path = public as $$ select public._rider_run_at(now()) $$;

-- A short payment needs a reason; paying more than the bill never works. Repeating the same call is a no-op (offline replay).
create or replace function public.record_payment(p_order_id bigint, p_upi numeric, p_cash numeric, p_reason text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders; due numeric;
begin
  if uid is null or public.user_role() <> 'rider' then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.rider_id is distinct from uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  if coalesce(p_upi, 0) < 0 or coalesce(p_cash, 0) < 0 or p_upi <> round(p_upi, 2) or p_cash <> round(p_cash, 2) then raise exception 'bad_amount'; end if;
  if o.status = 'delivered' then
    if o.paid_upi = p_upi and o.paid_cash = p_cash then return jsonb_build_object('order_id', o.id, 'status', 'delivered', 'repeat', true); end if;
    raise exception 'already_recorded';
  end if;
  if o.status <> 'out' then raise exception 'invalid_transition' using detail = o.status || ' -> delivered'; end if;
  due := coalesce(o.final_total, o.est_total);
  if p_upi + p_cash > due then raise exception 'overpaid'; end if;
  if p_upi + p_cash < due and nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'reason_required'; end if;
  update orders set paid_upi = p_upi, paid_cash = p_cash, status = 'delivered' where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'delivered', uid, nullif(btrim(coalesce(p_reason, '')), ''));
  return jsonb_build_object('order_id', o.id, 'status', 'delivered', 'repeat', false);
end $$;

create or replace function public.settle_cash(p_rider_id uuid, p_day date, p_received numeric, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare expected numeric; diff numeric;
begin
  if public.user_role() <> 'owner' then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_received is null or p_received < 0 or p_received <> round(p_received, 2) then raise exception 'bad_amount'; end if;
  select coalesce(sum(paid_cash), 0) into expected from orders where rider_id = p_rider_id and slot_day = p_day and status = 'delivered';
  diff := p_received - expected;
  if diff <> 0 and nullif(btrim(coalesce(p_note, '')), '') is null then raise exception 'note_required'; end if;
  begin
    insert into cash_settlements (rider_id, day, expected, received, by_user, note) values (p_rider_id, p_day, expected, p_received, auth.uid(), nullif(btrim(coalesce(p_note, '')), ''));
  exception when unique_violation then raise exception 'already_settled';
  end;
  return jsonb_build_object('expected', expected, 'received', p_received, 'difference', diff);
end $$;

create or replace function public.mark_supplier_delayed(p_supplier_id int, p_delayed boolean) returns int
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if public.user_role() <> 'owner' then raise exception 'not_allowed' using errcode = '42501'; end if;
  update suppliers set delayed = p_delayed where id = p_supplier_id;
  if not found then raise exception 'no_such_supplier' using errcode = 'P0002'; end if;
  if p_delayed then
    update variants v set available = false, supplier_off = true, updated_at = now()
      where v.available and v.product_id in (select product_id from product_suppliers where supplier_id = p_supplier_id and is_main);
  else
    update variants v set available = true, supplier_off = false, updated_at = now()
      where v.supplier_off and v.product_id in (select product_id from product_suppliers where supplier_id = p_supplier_id and is_main);
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.stock_in(p_supplier_id int, p_lines jsonb) returns int
language plpgsql volatile security definer set search_path = public as $$
declare l jsonb; n int := 0;
begin
  if public.user_role() not in ('picker','billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    if coalesce((l->>'qty')::numeric, 0) <= 0 then raise exception 'bad_qty'; end if;
    insert into stock_moves (variant_id, kind, qty, supplier_id, by_user, note) values ((l->>'variant_id')::uuid, 'in', (l->>'qty')::numeric, p_supplier_id, auth.uid(), 'stock in');
    update variants set available = true where id = (l->>'variant_id')::uuid and not supplier_off and not available;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function public.assign_rider(bigint, uuid), public._rider_run_at(timestamptz), public.rider_run(), public.record_payment(bigint, numeric, numeric, text),
  public.settle_cash(uuid, date, numeric, text), public.mark_supplier_delayed(int, boolean), public.stock_in(int, jsonb) from public, anon;
revoke execute on function public._rider_run_at(timestamptz) from authenticated;
grant execute on function public.assign_rider(bigint, uuid), public.rider_run(), public.record_payment(bigint, numeric, numeric, text),
  public.settle_cash(uuid, date, numeric, text), public.mark_supplier_delayed(int, boolean), public.stock_in(int, jsonb) to authenticated;
