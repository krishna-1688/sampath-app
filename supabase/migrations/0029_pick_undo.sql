-- 0029 (M10.2): record_pick gets {variant_id, undo:true}: the line returns to untouched and its stock comes back (compensating moves, nothing deleted).
create or replace function public.record_pick(p_order_id bigint, p_lines jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); r text := public.user_role(); o orders; l jsonb; it order_items;
  picked int; oos boolean; swap uuid; delta int; n int := 0;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if r not in ('picker','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.status <> 'picking' then raise exception 'not_picking' using detail = o.status; end if;

  for l in select * from jsonb_array_elements(p_lines) loop
    select * into it from order_items where order_id = p_order_id and variant_id = (l->>'variant_id')::uuid for update;
    if not found then raise exception 'no_such_line' using detail = l->>'variant_id'; end if;
    -- undo: back to untouched. The stock this line had taken (picked, or the swapped-in item) is returned with compensating moves.
    if coalesce((l->>'undo')::boolean, false) then
      if coalesce(it.picked_qty, 0) > 0 then insert into stock_moves (variant_id, kind, qty, order_id, by_user, note) values (it.variant_id, 'in', it.picked_qty, p_order_id, uid, 'undo pick'); end if;
      if it.swap_id is not null then insert into stock_moves (variant_id, kind, qty, order_id, by_user, note) values (it.swap_id, 'in', it.qty, p_order_id, uid, 'undo swap'); end if;
      update order_items set picked_qty = null, line_status = 'ok', swap_id = null where order_id = p_order_id and variant_id = it.variant_id;
      n := n + 1;
      continue;
    end if;
    oos := coalesce((l->>'out_of_stock')::boolean, false);
    picked := case when oos then 0 else coalesce((l->>'picked_qty')::int, it.qty) end;
    if picked < 0 or picked > it.qty then raise exception 'bad_qty' using detail = l->>'variant_id'; end if;
    swap := nullif(l->>'swap_id', '')::uuid;

    -- an earlier swap on this line is undone first (its stock goes back)
    if it.swap_id is not null then insert into stock_moves (variant_id, kind, qty, order_id, by_user, note) values (it.swap_id, 'in', it.qty, p_order_id, uid, 'undo swap'); end if;

    -- put back whatever this line had taken before, then take the new amount: one compensating move, one new move
    delta := picked - coalesce(it.picked_qty, 0);
    if delta > 0 then insert into stock_moves (variant_id, kind, qty, order_id, by_user, note) values (it.variant_id, 'pick', delta, p_order_id, uid, 'pick');
    elsif delta < 0 then insert into stock_moves (variant_id, kind, qty, order_id, by_user, note) values (it.variant_id, 'in', -delta, p_order_id, uid, 'undo pick'); end if;

    if oos then
      if o.missing_rule = 'replace' then
        if swap is null then raise exception 'swap_required' using detail = l->>'variant_id'; end if;
        update order_items set picked_qty = 0, line_status = 'swapped', swap_id = swap where order_id = p_order_id and variant_id = it.variant_id;
        insert into stock_moves (variant_id, kind, qty, order_id, by_user, note) values (swap, 'pick', it.qty, p_order_id, uid, 'swap for ' || it.variant_id);
      elsif o.missing_rule = 'call' then
        update order_items set picked_qty = 0, line_status = 'waiting_customer', swap_id = null where order_id = p_order_id and variant_id = it.variant_id;
      else
        update order_items set picked_qty = 0, line_status = 'missing', swap_id = null where order_id = p_order_id and variant_id = it.variant_id;
      end if;
    else
      update order_items set picked_qty = picked, line_status = 'ok', swap_id = null where order_id = p_order_id and variant_id = it.variant_id;
    end if;
    n := n + 1;
  end loop;
  return jsonb_build_object('order_id', p_order_id, 'lines', n);
end $$;

revoke execute on function public.record_pick(bigint, jsonb) from public, anon;
grant execute on function public.record_pick(bigint, jsonb) to authenticated;
