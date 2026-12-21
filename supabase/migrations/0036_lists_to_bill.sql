-- 0036 (M11.4): the queue of list orders waiting for a bill, oldest first.
create or replace function public.lists_to_bill() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.user_role() not in ('billing', 'owner', 'picker') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'order_id', o.id, 'created_at', o.created_at, 'customer_name', c.name, 'customer_phone', c.phone, 'customer_notes', c.notes,
      'village', a.village, 'note', o.list_note, 'missing_rule', o.missing_rule, 'pay_mode', o.pay_mode, 'slot_day', o.slot_day, 'slot_part', o.slot_part,
      'trust_limit', o.trust_limit,
      'first_order', not exists (select 1 from orders x where x.user_id = o.user_id and x.id <> o.id and x.status <> 'cancelled'),
      'photos', coalesce((select jsonb_agg(lp.path order by lp.path) from list_photos lp where lp.order_id = o.id), '[]'::jsonb)) order by o.created_at, o.id)
    from orders o join profiles c on c.id = o.user_id left join addresses a on a.id = o.address_id
    where o.kind = 'list' and o.status = 'list_received'), '[]'::jsonb);
end $$;
revoke execute on function public.lists_to_bill() from public, anon;
grant execute on function public.lists_to_bill() to authenticated;
