-- 0032 (M9.2): everything staff need to answer "where is my order" from one call.
create or replace function public.staff_order_detail(p_order_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders; cp profiles; rp profiles; a addresses;
begin
  if public.user_role() not in ('owner', 'billing', 'picker') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  select * into cp from profiles where id = o.user_id;
  select * into a from addresses where id = o.address_id;
  if o.rider_id is not null then select * into rp from profiles where id = o.rider_id; end if;
  return jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'kind', o.kind, 'source', o.source, 'status', o.status, 'slot_day', o.slot_day, 'slot_part', o.slot_part,
      'est_total', o.est_total, 'final_total', o.final_total, 'fee', o.fee, 'bill_no', o.bill_no, 'paid_upi', o.paid_upi, 'paid_cash', o.paid_cash,
      'pay_mode', o.pay_mode, 'missing_rule', o.missing_rule, 'note', o.note, 'list_note', o.list_note, 'created_at', o.created_at,
      'rider_id', o.rider_id, 'rider_name', rp.name, 'rider_phone', rp.phone),
    'customer', jsonb_build_object('id', cp.id, 'name', cp.name, 'phone', cp.phone, 'notes', cp.notes),
    'address', jsonb_build_object('village', a.village, 'landmark', a.landmark, 'lat', a.lat, 'lng', a.lng, 'km', a.km, 'alt_phone', a.alt_phone),
    'items', coalesce((select jsonb_agg(jsonb_build_object('variant_id', i.variant_id, 'name_ta', p.name_ta, 'name_en', p.name_en, 'size', v.size_label,
        'qty', i.qty, 'picked_qty', i.picked_qty, 'line_status', coalesce(i.line_status, 'ok'), 'price', i.price) order by p.name_en)
      from order_items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id where i.order_id = o.id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'reason', e.reason, 'at', e.at, 'by_name', u.name) order by e.at, e.id)
      from order_events e left join profiles u on u.id = e.by_user where e.order_id = o.id), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('path', lp.path) order by lp.created_at) from list_photos lp where lp.order_id = o.id), '[]'::jsonb));
end $$;
revoke execute on function public.staff_order_detail(bigint) from public, anon, authenticated;
grant execute on function public.staff_order_detail(bigint) to authenticated;
