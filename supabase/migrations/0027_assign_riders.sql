-- 0027 (M9.4): assign many billed orders to one rider in one go. A function is one transaction, so if any order cannot be
-- assigned (not billed, wrong rider role, ...) assign_rider raises and none are assigned.
create or replace function public.assign_riders(p_order_ids bigint[], p_rider_id uuid) returns int
language plpgsql volatile security definer set search_path = public as $$
declare oid bigint; n int := 0;
begin
  if public.user_role() not in ('billing', 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_order_ids is null or cardinality(p_order_ids) = 0 then raise exception 'nothing_to_assign'; end if;
  foreach oid in array p_order_ids loop
    if not exists (select 1 from orders where id = oid and status = 'billed') then raise exception 'invalid_transition' using detail = 'only billed orders can be assigned'; end if;
    perform public.assign_rider(oid, p_rider_id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- The riders a staff member can pick from.
create or replace function public.riders_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.user_role() not in ('billing', 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'phone', phone) order by name, id) from profiles where role = 'rider' and not blocked), '[]'::jsonb);
end $$;
revoke execute on function public.assign_riders(bigint[], uuid), public.riders_list() from public, anon, authenticated;
grant execute on function public.assign_riders(bigint[], uuid), public.riders_list() to authenticated;
