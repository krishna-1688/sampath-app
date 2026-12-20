-- 0024 (M12.3): everything the rider needs at one door. Riders cannot read orders or addresses directly (RLS), so this is the only way.
create or replace function public.rider_stop(p_order_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders; a addresses; c profiles;
begin
  if uid is null or public.user_role() <> 'rider' then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.rider_id is distinct from uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  select * into a from addresses where id = o.address_id;
  select * into c from profiles where id = o.user_id;
  return jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'status', o.status, 'total', coalesce(o.final_total, o.est_total), 'pay_mode', o.pay_mode,
      'paid_upi', o.paid_upi, 'paid_cash', o.paid_cash, 'name', c.name, 'phone', c.phone, 'alt_phone', a.alt_phone,
      'village', a.village, 'landmark', a.landmark, 'lat', a.lat, 'lng', a.lng, 'km', a.km, 'tries', (select count(*) from order_events e where e.order_id = o.id and e.status = 'returned')),
    'items', coalesce((select jsonb_agg(jsonb_build_object('name_ta', p.name_ta, 'name_en', p.name_en, 'size', v.size_label, 'qty', case when i.line_status = 'swapped' then i.qty else coalesce(i.picked_qty, i.qty) end,
        'swapped', i.swap_id is not null, 'line_status', i.line_status) order by p.name_en)
      from order_items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id
      where i.order_id = o.id and coalesce(i.line_status, 'ok') not in ('missing', 'waiting_customer', 'removed')), '[]'::jsonb));
end $$;
revoke execute on function public.rider_stop(bigint) from public, anon, authenticated;
grant execute on function public.rider_stop(bigint) to authenticated;
