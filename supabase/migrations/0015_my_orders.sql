-- 0015 (M8.2): the customer's order list, newest first, keyset-paged (created_at, id), split by kind.
create or replace function public.my_orders(p_kind text default null, p_limit int default 20, p_before timestamptz default null, p_before_id bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lim int := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'created_at')::timestamptz desc, (x->>'id')::bigint desc) from (
    select jsonb_build_object('id', o.id, 'kind', o.kind, 'status', o.status, 'slot_day', o.slot_day, 'slot_part', o.slot_part,
        'total', coalesce(o.final_total, o.est_total), 'bill_no', o.bill_no, 'created_at', o.created_at,
        'item_count', (select count(*) from order_items i where i.order_id = o.id)) x
    from orders o
    where o.user_id = auth.uid()
      and (p_kind is null or (p_kind = 'list' and o.kind = 'list') or (p_kind = 'items' and o.kind <> 'list'))
      and (p_before is null or (o.created_at, o.id) < (p_before, coalesce(p_before_id, 9223372036854775807)))
    order by o.created_at desc, o.id desc limit lim) s), '[]'::jsonb);
end $$;
revoke execute on function public.my_orders(text, int, timestamptz, bigint) from public, anon;
grant execute on function public.my_orders(text, int, timestamptz, bigint) to authenticated;
