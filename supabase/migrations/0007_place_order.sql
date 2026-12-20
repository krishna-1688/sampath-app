-- 0007_place_order (M7.4, M7.5a, M7.5b): which slots are open, and the one function that places a cart order.
-- Prices come from cart_quote (D-005); the phone's prices are never read. Times are Asia/Kolkata.
-- Open points: first-order cash cap 2000 comes from the spec edge case "first order capped at Rs 2,000 cash" (setting, owner can change);
-- cart orders always take one place (the "40 lines = 2 places" rule is for list orders, M11).

alter table orders add column idempotency_key text;
create unique index orders_idem on orders (user_id, idempotency_key) where idempotency_key is not null;
insert into settings (key, value) values ('first_order_cash_cap', '2000') on conflict (key) do nothing;

create or replace function public.slot_order(p_part text) returns int language sql immutable as $$
  select case p_part when 'morning' then 0 else 1 end $$;

-- The earliest slot for an order placed at p_now: before the cutoff -> today evening, otherwise tomorrow morning.
create or replace function public.earliest_slot(p_kind text default 'cart', p_now timestamptz default now()) returns jsonb
language sql stable as $$
  select case when (p_now at time zone 'Asia/Kolkata')::time < (case when p_kind = 'list' then time '11:00' else time '13:00' end)
              then jsonb_build_object('day', public.ist_date(p_now), 'part', 'evening')
              else jsonb_build_object('day', public.ist_date(p_now) + 1, 'part', 'morning') end $$;

create or replace function public.available_slots(p_kind text default 'cart', p_now timestamptz default now()) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare e jsonb := public.earliest_slot(p_kind, p_now); out jsonb;
begin
  select coalesce(jsonb_agg(x order by x->>'day', public.slot_order(x->>'part')), '[]') into out from (
    select jsonb_build_object('day', s.day, 'part', s.part, 'left', greatest(s.capacity - s.booked, 0),
             'closed', s.closed, 'full', s.booked >= s.capacity,
             'earliest', (s.day = (e->>'day')::date and s.part = e->>'part')) x
    from slots s
    where (s.day, public.slot_order(s.part)) >= ((e->>'day')::date, public.slot_order(e->>'part'))
    order by s.day, public.slot_order(s.part) limit 6) t;
  return out;
end $$;

create or replace function public._place_order_at(
  p_address_id uuid, p_items jsonb, p_missing_rule text, p_pay_mode text,
  p_slot_day date default null, p_slot_part text default null,
  p_key text default null, p_now timestamptz default now()) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  prof profiles; addr addresses; q jsonb; l jsonb; merged jsonb; wanted int;
  e jsonb := public.earliest_slot('cart', p_now); target_day date; target_part text;
  cand record; locked slots; chosen slots; moved jsonb; oid bigint; cap numeric; existing orders;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into prof from profiles where id = uid;
  if not found or prof.blocked then raise exception 'blocked' using errcode = '42501'; end if;

  if p_key is not null then
    select * into existing from orders where user_id = uid and idempotency_key = p_key;
    if found then
      return jsonb_build_object('order_id', existing.id, 'slot_day', existing.slot_day, 'slot_part', existing.slot_part,
                                'total', existing.est_total, 'fee', existing.fee, 'moved_from', null, 'repeat', true);
    end if;
  end if;

  if p_missing_rule not in ('call','replace','remove') then raise exception 'bad_missing_rule'; end if;
  if p_pay_mode not in ('cash','upi') then raise exception 'bad_pay_mode'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) i where coalesce((i->>'qty')::int, 0) < 1) then raise exception 'bad_qty'; end if;

  select * into addr from addresses where id = p_address_id and user_id = uid;
  if not found then raise exception 'bad_address'; end if;
  if addr.zone is null then raise exception 'no_zone'; end if;

  -- duplicate variant lines are merged; the phone's own price fields are ignored
  select jsonb_agg(jsonb_build_object('variant_id', v, 'qty', n)) into merged
    from (select (i->>'variant_id')::uuid v, sum((i->>'qty')::int) n from jsonb_array_elements(p_items) i group by 1) m;
  select count(*) into wanted from jsonb_array_elements(merged);

  q := public.cart_quote(merged, addr.zone);
  if jsonb_array_length(q->'lines') < wanted then
    -- a variant that is not in delivery is dropped by cart_quote: name the first one that is missing
    raise exception 'unavailable' using detail = (select m->>'variant_id' from jsonb_array_elements(merged) m
      where not exists (select 1 from jsonb_array_elements(q->'lines') x where x->>'variant_id' = m->>'variant_id') limit 1);
  end if;
  for l in select * from jsonb_array_elements(q->'lines') loop
    if l->>'issue' = 'unavailable' then raise exception 'unavailable' using detail = l->>'variant_id'; end if;
    if l->>'issue' = 'max_qty' then raise exception 'max_qty' using detail = l->>'variant_id'; end if;
  end loop;
  if (q->>'below_min')::boolean then raise exception 'below_min' using detail = q->>'min_order'; end if;

  select (value #>> '{}')::numeric into cap from settings where key = 'first_order_cash_cap';
  if p_pay_mode = 'cash' and (q->>'total')::numeric > coalesce(cap, 2000)
     and not exists (select 1 from orders where user_id = uid and status <> 'cancelled') then
    raise exception 'first_order_call' using detail = cap::text;
  end if;

  -- slot: the customer's later choice if it is not before the earliest, else the earliest
  target_day := (e->>'day')::date; target_part := e->>'part';
  if p_slot_day is not null and p_slot_part is not null
     and (p_slot_day, public.slot_order(p_slot_part)) > (target_day, public.slot_order(target_part)) then
    target_day := p_slot_day; target_part := p_slot_part;
  end if;
  for cand in select day, part from slots
              where (day, public.slot_order(part)) >= (target_day, public.slot_order(target_part)) and not closed
              order by day, public.slot_order(part) limit 30 loop
    select * into locked from slots where day = cand.day and part = cand.part for update;
    if not locked.closed and locked.booked < locked.capacity then chosen := locked; exit; end if;
  end loop;
  if chosen.day is null then raise exception 'no_slot'; end if;
  update slots set booked = booked + 1 where day = chosen.day and part = chosen.part;
  if chosen.day <> target_day or chosen.part <> target_part then
    moved := jsonb_build_object('day', target_day, 'part', target_part);
  end if;

  insert into orders (user_id, address_id, slot_day, slot_part, kind, status, missing_rule, pay_mode, est_total, fee, idempotency_key)
    values (uid, p_address_id, chosen.day, chosen.part, 'items', 'placed', p_missing_rule, p_pay_mode,
            (q->>'total')::numeric, (q->>'delivery_fee')::numeric, p_key) returning id into oid;
  insert into order_items (order_id, variant_id, qty, price)
    select oid, (x->>'variant_id')::uuid, (x->>'qty')::int, (x->>'price')::numeric from jsonb_array_elements(q->'lines') x;
  insert into order_events (order_id, status, by_user) values (oid, 'placed', uid);

  return jsonb_build_object('order_id', oid, 'slot_day', chosen.day, 'slot_part', chosen.part,
                            'total', (q->>'total')::numeric, 'fee', (q->>'delivery_fee')::numeric, 'moved_from', moved, 'repeat', false);
end $$;

-- The clock-taking version is for tests and jobs only: no app role may call it, or a client could dodge the cutoff.
revoke execute on function public._place_order_at(uuid, jsonb, text, text, date, text, text, timestamptz) from public, anon, authenticated;

create or replace function public.place_order(
  p_address_id uuid, p_items jsonb, p_missing_rule text, p_pay_mode text,
  p_slot_day date default null, p_slot_part text default null, p_key text default null) returns jsonb
language sql volatile security definer set search_path = public as $$
  select public._place_order_at(p_address_id, p_items, p_missing_rule, p_pay_mode, p_slot_day, p_slot_part, p_key, now()) $$;
revoke execute on function public.place_order(uuid, jsonb, text, text, date, text, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, text, date, text, text) to authenticated;
grant execute on function public.available_slots(text, timestamptz) to anon, authenticated;
