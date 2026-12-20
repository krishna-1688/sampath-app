-- 0017 (M8.4): the customer changes the lines of an order while it is still 'placed'. Cancelling is set_order_status.
-- Same checks as place_order; prices come from the database now (D-005); the final amount is the billing software's (D-007).
create or replace function public.edit_order(p_order_id bigint, p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); o orders; addr addresses; merged jsonb; q jsonb; l jsonb; wanted int;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id and user_id = uid for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.status <> 'placed' or o.kind <> 'items' then raise exception 'not_editable' using detail = o.status; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) i where coalesce((i->>'qty')::int, 0) < 1) then raise exception 'bad_qty'; end if;
  select * into addr from addresses where id = o.address_id;
  if addr.zone is null then raise exception 'no_zone'; end if;

  select jsonb_agg(jsonb_build_object('variant_id', v, 'qty', n)) into merged
    from (select (i->>'variant_id')::uuid v, sum((i->>'qty')::int) n from jsonb_array_elements(p_items) i group by 1) m;
  select count(*) into wanted from jsonb_array_elements(merged);
  q := public.cart_quote(merged, addr.zone);
  if jsonb_array_length(q->'lines') < wanted then
    raise exception 'unavailable' using detail = (select m->>'variant_id' from jsonb_array_elements(merged) m
      where not exists (select 1 from jsonb_array_elements(q->'lines') x where x->>'variant_id' = m->>'variant_id') limit 1);
  end if;
  for l in select * from jsonb_array_elements(q->'lines') loop
    if l->>'issue' = 'unavailable' then raise exception 'unavailable' using detail = l->>'variant_id'; end if;
    if l->>'issue' = 'max_qty' then raise exception 'max_qty' using detail = l->>'variant_id'; end if;
  end loop;
  if (q->>'below_min')::boolean then raise exception 'below_min' using detail = q->>'min_order'; end if;

  delete from order_items where order_id = p_order_id;
  insert into order_items (order_id, variant_id, qty, price)
    select p_order_id, (x->>'variant_id')::uuid, (x->>'qty')::int, (x->>'price')::numeric from jsonb_array_elements(q->'lines') x;
  update orders set est_total = (q->>'total')::numeric, fee = (q->>'delivery_fee')::numeric where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'placed', uid, 'edited by customer');
  return jsonb_build_object('order_id', p_order_id, 'total', (q->>'total')::numeric, 'fee', (q->>'delivery_fee')::numeric);
end $$;
revoke execute on function public.edit_order(bigint, jsonb) from public, anon;
grant execute on function public.edit_order(bigint, jsonb) to authenticated;
