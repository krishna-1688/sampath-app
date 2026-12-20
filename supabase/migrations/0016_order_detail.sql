-- 0016 (M8.3): one call for the order status screen. Only the order's own customer; the rider's contact only once the order is out or later.
-- The shop's phone number is not in any source document (OQ-34): empty until the owner sets it.
insert into settings (key, value) values ('shop_phone', 'null') on conflict (key) do nothing;

create or replace function public.order_detail(p_order_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders; show_rider boolean; rp profiles;
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id and user_id = auth.uid();
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  show_rider := o.status in ('out', 'delivered', 'returned') and o.rider_id is not null;
  if show_rider then select * into rp from profiles where id = o.rider_id; end if;
  return jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'kind', o.kind, 'status', o.status, 'slot_day', o.slot_day, 'slot_part', o.slot_part,
      'total', coalesce(o.final_total, o.est_total), 'bill_no', o.bill_no, 'missing_rule', o.missing_rule, 'created_at', o.created_at,
      'rider_name', case when show_rider then rp.name end, 'rider_phone', case when show_rider then rp.phone end,
      'shop_phone', (select nullif(value #>> '{}', '') from settings where key = 'shop_phone')),
    'items', coalesce((select jsonb_agg(jsonb_build_object('variant_id', i.variant_id, 'name_ta', p.name_ta, 'name_en', p.name_en, 'size', v.size_label,
        'qty', i.qty, 'picked_qty', i.picked_qty, 'line_status', i.line_status, 'price', i.price,
        'swap_name_ta', sp.name_ta, 'swap_name_en', sp.name_en) order by p.name_en)
      from order_items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id
      left join variants sv on sv.id = i.swap_id left join products sp on sp.id = sv.product_id
      where i.order_id = o.id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'reason', e.reason, 'at', e.at) order by e.at, e.id)
      from order_events e where e.order_id = o.id), '[]'::jsonb));
end $$;
revoke execute on function public.order_detail(bigint) from public, anon;
grant execute on function public.order_detail(bigint) to authenticated;
