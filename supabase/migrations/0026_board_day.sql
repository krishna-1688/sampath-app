-- 0026 (M9.1): everything the Today board shows, in one call for staff. Lists waiting for a price are not tied to a day.
create or replace function public.board_day(p_day date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.user_role() not in ('owner', 'billing', 'picker') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'orders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'status', o.status, 'slot_part', o.slot_part, 'kind', o.kind, 'source', o.source, 'pay_mode', o.pay_mode,
        'total', coalesce(o.final_total, o.est_total), 'bill_no', o.bill_no, 'bill_flag', o.bill_flag, 'rider_id', o.rider_id,
        'customer_name', p.name, 'village', a.village,
        'items', coalesce((select sum(i.qty) from order_items i where i.order_id = o.id), 0),
        'first_order', not exists (select 1 from orders e where e.user_id = o.user_id and e.id < o.id),
        'created_at', o.created_at) order by o.id)
      from orders o left join profiles p on p.id = o.user_id left join addresses a on a.id = o.address_id
      where o.slot_day = p_day and o.status not in ('cancelled')), '[]'::jsonb),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('part', s.part, 'capacity', s.capacity, 'booked', s.booked, 'closed', s.closed) order by public.slot_order(s.part))
      from slots s where s.day = p_day), '[]'::jsonb),
    'lists_waiting', jsonb_build_object(
      'count', (select count(*) from orders where status = 'list_received'),
      'oldest_at', (select min(created_at) from orders where status = 'list_received')));
end $$;
revoke execute on function public.board_day(date) from public, anon, authenticated;
grant execute on function public.board_day(date) to authenticated;
