-- 0023 (M12.3): "can't deliver" for riders, and a fix for who may edit a profile.
--
-- 1. SECURITY: 0001 granted UPDATE on all profile columns to every signed-in user, and the row policy only checks the row
--    and role='customer'. A blocked customer could un-block themselves, and anyone could change their phone or notes.
--    A customer may now change only their name and language. Staff change roles/blocks through RPCs, never directly.
-- 2. profiles.cod_blocked: set when a delivery fails twice; the shop board reads it (enforcing it at checkout: OQ-36).
-- 3. report_failed_delivery: first failure -> returned (the shop re-slots it from the board: returned -> placed);
--    second failure of the same order -> cancelled and the customer is flagged no cash on delivery.
revoke update on public.profiles from authenticated;
grant update (name, lang) on public.profiles to authenticated;

alter table public.profiles add column if not exists cod_blocked boolean not null default false;

create or replace function public.report_failed_delivery(p_order_id bigint, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); o orders; why text := nullif(btrim(coalesce(p_reason, '')), ''); earlier int; flag boolean;
begin
  if uid is null or public.user_role() <> 'rider' then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.rider_id is distinct from uid then raise exception 'not_your_order' using errcode = '42501'; end if;

  -- the offline queue may send the same report twice: the second one changes nothing
  if o.status in ('returned', 'cancelled') then
    return jsonb_build_object('order_id', o.id, 'status', o.status, 'cod_blocked', (select cod_blocked from profiles where id = o.user_id), 'repeat', true);
  end if;
  if o.status <> 'out' then raise exception 'invalid_transition' using detail = o.status || ' -> returned'; end if;
  if why is null then raise exception 'reason_required'; end if;
  if why not in ('not_home', 'refused', 'wrong_address') then raise exception 'bad_reason'; end if;

  select count(*) into earlier from order_events where order_id = o.id and status = 'returned';
  insert into order_events (order_id, status, by_user, reason) values (o.id, 'returned', uid, why);
  if earlier = 0 then
    update orders set status = 'returned' where id = o.id;
    flag := false;
  else
    insert into order_events (order_id, status, by_user, reason) values (o.id, 'cancelled', uid, 'second failed delivery: ' || why);
    update orders set status = 'cancelled' where id = o.id;
    update profiles set cod_blocked = true where id = o.user_id;
    flag := true;
  end if;
  return jsonb_build_object('order_id', o.id, 'status', case when earlier = 0 then 'returned' else 'cancelled' end, 'cod_blocked', flag, 'repeat', false);
end $$;
revoke execute on function public.report_failed_delivery(bigint, text) from public, anon, authenticated;
grant execute on function public.report_failed_delivery(bigint, text) to authenticated;
