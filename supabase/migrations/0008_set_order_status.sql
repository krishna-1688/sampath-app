-- 0008_set_order_status (M8.1): the only way an order's status changes. Allowed moves and roles come from order_transitions (M2.3).
create or replace function public.set_order_status(p_order_id bigint, p_to text, p_reason text default null) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  r text := public.user_role();
  o orders;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;

  -- who may touch this order at all: its customer, its rider, or staff
  if r = 'customer' and o.user_id <> uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  if r = 'rider' and o.rider_id is distinct from uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  if r not in ('customer','rider','picker','billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;

  if o.status = p_to then return o.status; end if; -- repeated call (rider offline queue): no-op

  if not exists (select 1 from order_transitions t where t.from_status = o.status and t.to_status = p_to and r = any (t.roles)) then
    raise exception 'invalid_transition' using detail = o.status || ' -> ' || p_to || ' as ' || r;
  end if;
  if p_to in ('cancelled','returned') and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required';
  end if;

  update orders set status = p_to where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, p_to, uid, nullif(btrim(p_reason), ''));

  -- cancelling hands the delivery place back
  if p_to = 'cancelled' and o.slot_day is not null and o.status in ('placed','picking','packed','billed') then
    update slots set booked = greatest(booked - 1, 0) where day = o.slot_day and part = o.slot_part;
  end if;
  return p_to;
end $$;

revoke execute on function public.set_order_status(bigint, text, text) from public, anon;
grant execute on function public.set_order_status(bigint, text, text) to authenticated;
