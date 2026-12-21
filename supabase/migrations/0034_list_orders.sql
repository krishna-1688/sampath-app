-- 0034 (M11.3 to M11.7 data): list photo orders.
--  * submit_list_order: photos (already uploaded to the private `lists` bucket under the customer's own folder) + note + address + rules.
--    Cutoff 11:00 IST: before it today evening, from it tomorrow morning (earliest_slot('list')). One slot place is booked at once.
--  * price_list_order: staff bill the list in the billing software and type bill number, amount, item count and a note (D-007).
--    Under the list minimum needs "send anyway" (D-009); over 40 lines takes a second slot place; a trusting customer whose total is within
--    the limit goes straight to placed (OQ-12: the limit is the setting list_trust_limit, a placeholder until answered).
--  * approve_list_order: the customer approves a priced list and it becomes placed.
--  * list photos get delete_after = 60 days after the order is delivered or cancelled (M11.7).
--  * save_monthly_list: keeps the photos and note of a list so it can be sent again (D-007: lists have no item lines).
insert into settings (key, value) values ('list_min', '500'), ('list_free_above', '1500'), ('list_trust_limit', '3000'), ('list_two_places_over', '40')
  on conflict (key) do nothing;

alter table orders add column if not exists shop_note text;
alter table orders add column if not exists item_count int;
alter table list_photos add column if not exists delete_after date;

create or replace function public._setting_num(p_key text, p_default numeric) returns numeric
language sql stable as $$ select coalesce((select (value #>> '{}')::numeric from settings where key = p_key), p_default) $$;

-- Books one place in the first open slot at or after the earliest one for this kind (or the customer's later choice).
create or replace function public._book_slot(p_kind text, p_day date, p_part text, p_now timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare e jsonb := public.earliest_slot(p_kind, p_now); target_day date := (e->>'day')::date; target_part text := e->>'part'; cand record; locked slots; chosen slots;
begin
  if p_day is not null and p_part is not null and (p_day, public.slot_order(p_part)) > (target_day, public.slot_order(target_part)) then
    target_day := p_day; target_part := p_part;
  end if;
  for cand in select day, part from slots where (day, public.slot_order(part)) >= (target_day, public.slot_order(target_part)) and not closed
              order by day, public.slot_order(part) limit 30 loop
    select * into locked from slots where day = cand.day and part = cand.part for update;
    if not locked.closed and locked.booked < locked.capacity then chosen := locked; exit; end if;
  end loop;
  if chosen.day is null then raise exception 'no_slot'; end if;
  update slots set booked = booked + 1 where day = chosen.day and part = chosen.part;
  return jsonb_build_object('day', chosen.day, 'part', chosen.part);
end $$;
revoke execute on function public._book_slot(text, date, text, timestamptz) from public, anon, authenticated;

create or replace function public._submit_list_order_at(
  p_address_id uuid, p_paths text[], p_note text, p_missing_rule text, p_pay_mode text, p_trust boolean,
  p_slot_day date, p_slot_part text, p_key text, p_now timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); prof profiles; addr addresses; existing orders; s jsonb; oid bigint; pth text; n int := 0;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into prof from profiles where id = uid;
  if not found or prof.blocked then raise exception 'blocked' using errcode = '42501'; end if;
  if p_key is not null then
    select * into existing from orders where user_id = uid and idempotency_key = p_key;
    if found then return jsonb_build_object('order_id', existing.id, 'slot_day', existing.slot_day, 'slot_part', existing.slot_part, 'repeat', true); end if;
  end if;
  if p_missing_rule not in ('call', 'replace', 'remove') then raise exception 'bad_missing_rule'; end if;
  if p_pay_mode not in ('cash', 'upi') then raise exception 'bad_pay_mode'; end if;
  if p_paths is null or cardinality(p_paths) = 0 then raise exception 'no_photos'; end if;
  if cardinality(p_paths) > 5 then raise exception 'too_many_photos'; end if;
  foreach pth in array p_paths loop
    if pth is null or left(pth, length(uid::text) + 1) <> uid::text || '/' or pth like '%..%' then raise exception 'bad_path'; end if;
  end loop;
  select * into addr from addresses where id = p_address_id and user_id = uid;
  if not found then raise exception 'bad_address'; end if;
  if addr.zone is null then raise exception 'no_zone'; end if;

  s := public._book_slot('list', p_slot_day, p_slot_part, p_now);
  insert into orders (user_id, address_id, slot_day, slot_part, kind, source, status, missing_rule, pay_mode, list_note, trust_limit, idempotency_key)
    values (uid, p_address_id, (s->>'day')::date, s->>'part', 'list', 'app', 'list_received', p_missing_rule, p_pay_mode,
            nullif(btrim(coalesce(p_note, '')), ''), case when p_trust then public._setting_num('list_trust_limit', 3000) end, p_key)
    returning id into oid;
  foreach pth in array p_paths loop
    insert into list_photos (order_id, user_id, path) values (oid, uid, pth);
    n := n + 1;
  end loop;
  insert into order_events (order_id, status, by_user) values (oid, 'list_received', uid);
  return jsonb_build_object('order_id', oid, 'slot_day', s->>'day', 'slot_part', s->>'part', 'photos', n, 'repeat', false);
end $$;
revoke execute on function public._submit_list_order_at(uuid, text[], text, text, text, boolean, date, text, text, timestamptz) from public, anon, authenticated;

create or replace function public.submit_list_order(
  p_address_id uuid, p_paths text[], p_note text, p_missing_rule text, p_pay_mode text, p_trust boolean default false,
  p_slot_day date default null, p_slot_part text default null, p_key text default null) returns jsonb
language sql volatile security definer set search_path = public as $$
  select public._submit_list_order_at(p_address_id, p_paths, p_note, p_missing_rule, p_pay_mode, p_trust, p_slot_day, p_slot_part, p_key, now()) $$;
revoke execute on function public.submit_list_order(uuid, text[], text, text, text, boolean, date, text, text) from public, anon;
grant execute on function public.submit_list_order(uuid, text[], text, text, text, boolean, date, text, text) to authenticated;

create or replace function public.price_list_order(p_order_id bigint, p_bill_no text, p_amount numeric, p_item_count int, p_note text default null, p_send_anyway boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders; bn text := nullif(btrim(coalesce(p_bill_no, '')), ''); other bigint; addr addresses; lmin numeric; free numeric; v_fee numeric;
  places int := 1; two_over int; sl slots; to_status text := 'priced';
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if public.user_role() not in ('billing', 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.kind <> 'list' or o.status <> 'list_received' then raise exception 'invalid_transition' using detail = o.status || ' -> priced'; end if;
  if bn is null then raise exception 'bill_no_required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then raise exception 'bad_amount'; end if;
  if p_item_count is null or p_item_count < 1 then raise exception 'bad_item_count'; end if;
  select id into other from orders where bill_no = bn and id <> p_order_id limit 1;
  if found then raise exception 'bill_no_taken' using detail = other::text; end if;
  lmin := public._setting_num('list_min', 500);
  if p_amount < lmin and not coalesce(p_send_anyway, false) then raise exception 'below_list_min' using detail = trim_scale(lmin)::text; end if;

  select * into addr from addresses where id = o.address_id;
  free := public._setting_num('list_free_above', 1500);
  v_fee := case when p_amount >= free then 0 else coalesce((select z.fee from zones z where z.code = addr.zone), 0) end;

  two_over := public._setting_num('list_two_places_over', 40)::int;
  if p_item_count > two_over then
    select * into sl from slots where day = o.slot_day and part = o.slot_part for update;
    if not found or sl.booked + 1 > sl.capacity then raise exception 'slot_full'; end if;
    update slots set booked = booked + 1 where day = o.slot_day and part = o.slot_part;
    places := 2;
  end if;

  if o.trust_limit is not null and p_amount <= o.trust_limit then to_status := 'placed'; end if;
  update orders set bill_no = bn, final_total = p_amount, fee = v_fee, item_count = p_item_count, shop_note = nullif(btrim(coalesce(p_note, '')), ''),
    status = to_status where id = p_order_id;
  insert into order_events (order_id, status, by_user) values (p_order_id, 'priced', uid);
  if to_status = 'placed' then insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'placed', uid, 'within trust limit'); end if;
  return jsonb_build_object('order_id', p_order_id, 'status', to_status, 'fee', v_fee, 'places', places);
end $$;
revoke execute on function public.price_list_order(bigint, text, numeric, int, text, boolean) from public, anon;
grant execute on function public.price_list_order(bigint, text, numeric, int, text, boolean) to authenticated;

create or replace function public.approve_list_order(p_order_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.user_id <> uid then raise exception 'not_allowed' using errcode = '42501'; end if;
  if o.kind <> 'list' then raise exception 'not_priced'; end if;
  if o.status = 'placed' then return jsonb_build_object('order_id', o.id, 'status', 'placed', 'repeat', true); end if;
  if o.status <> 'priced' then raise exception 'not_priced' using detail = o.status; end if;
  update orders set status = 'placed' where id = p_order_id;
  insert into order_events (order_id, status, by_user) values (p_order_id, 'placed', uid);
  return jsonb_build_object('order_id', o.id, 'status', 'placed', 'repeat', false);
end $$;
revoke execute on function public.approve_list_order(bigint) from public, anon;
grant execute on function public.approve_list_order(bigint) to authenticated;

create or replace function public.list_photos_expiry() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('delivered', 'cancelled') and old.status is distinct from new.status then
    update list_photos set delete_after = public.ist_date() + 60 where order_id = new.id and delete_after is null;
  end if;
  return new;
end $$;
drop trigger if exists orders_list_photos_expiry on orders;
create trigger orders_list_photos_expiry after update of status on orders for each row execute function public.list_photos_expiry();

create or replace function public.save_monthly_list(p_name text, p_paths text[], p_note text, p_remind_day int) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); pth text; sid uuid;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_paths is null or cardinality(p_paths) = 0 then raise exception 'no_photos'; end if;
  if cardinality(p_paths) > 5 then raise exception 'too_many_photos'; end if;
  if p_remind_day is not null and p_remind_day not between 1 and 28 then raise exception 'bad_day'; end if;
  foreach pth in array p_paths loop
    if pth is null or left(pth, length(uid::text) + 1) <> uid::text || '/' or pth like '%..%' then raise exception 'bad_path'; end if;
  end loop;
  insert into saved_lists (user_id, name, items, remind_day)
    values (uid, coalesce(nullif(btrim(coalesce(p_name, '')), ''), 'Monthly list'), jsonb_build_object('paths', to_jsonb(p_paths), 'note', nullif(btrim(coalesce(p_note, '')), '')), p_remind_day)
    returning id into sid;
  return sid;
end $$;
revoke execute on function public.save_monthly_list(text, text[], text, int) from public, anon;
grant execute on function public.save_monthly_list(text, text[], text, int) to authenticated;
