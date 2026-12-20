-- 0028 (M10.2): what the picking screen shows. Lines carry the shelf and up to 5 in-stock alternatives (same category, nearest price)
-- for the "replace with similar" rule. Pickers cannot read orders directly, so this is their only way in.
create or replace function public.pick_order(p_order_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders; c profiles; a addresses;
begin
  if public.user_role() not in ('picker', 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  select * into c from profiles where id = o.user_id;
  select * into a from addresses where id = o.address_id;
  return jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'status', o.status, 'slot_day', o.slot_day, 'slot_part', o.slot_part, 'missing_rule', o.missing_rule, 'pay_mode', o.pay_mode,
      'note', o.note, 'customer_name', c.name, 'customer_phone', c.phone, 'customer_notes', c.notes, 'village', a.village),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
        'variant_id', i.variant_id, 'name_ta', p.name_ta, 'name_en', p.name_en, 'size', v.size_label, 'shelf', p.shelf, 'qty', i.qty,
        'picked_qty', i.picked_qty, 'line_status', coalesce(i.line_status, 'ok'), 'price', i.price, 'swap_id', i.swap_id,
        'alternatives', coalesce((
          select jsonb_agg(jsonb_build_object('variant_id', v2.id, 'name_en', p2.name_en, 'name_ta', p2.name_ta, 'size', v2.size_label, 'price', v2.price) order by abs(v2.price - v.price), v2.id)
          from (select v2.* from variants v2 join products p2 on p2.id = v2.product_id
                where p2.category_id is not distinct from p.category_id and v2.id <> v.id and v2.available and p2.in_delivery and coalesce(v2.stock, 1) > 0
                order by abs(v2.price - v.price), v2.id limit 5) v2
          join products p2 on p2.id = v2.product_id), '[]'::jsonb))
        order by coalesce(p.shelf, '~'), p.name_en)
      from order_items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id
      where i.order_id = o.id), '[]'::jsonb));
end $$;
revoke execute on function public.pick_order(bigint) from public, anon, authenticated;
grant execute on function public.pick_order(bigint) to authenticated;
