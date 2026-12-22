-- 0055 (code audit, 22 Dec 2026, D-029): defects found by reading every function. Tests: packages/api/test/audit-fixes.test.ts.
-- Each function below is its latest version with only the change named above it.

-- 1. demand_lines read orders as the view owner, so it skipped RLS, and Supabase grants new views to the app keys:
--    anyone could list who bought what. Now it follows the caller's own rights and the app keys cannot read it.
--    The search and rail functions run as the owner and are not affected.
alter view public.demand_lines set (security_invoker = true);
revoke all on public.demand_lines from public, anon, authenticated;

-- 2. my_account: lists saved by the app are {paths, note} (0034), not an array, and made the whole call fail.
create or replace function public.my_account() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'name', (select name from profiles where id = v_uid),
    'phone', (select phone from profiles where id = v_uid),
    'since', (select to_char(min(created_at) at time zone 'Asia/Kolkata', 'YYYY-MM-DD') from orders where user_id = v_uid),
    'shop_phone', (select nullif(value #>> '{}', '') from settings where key = 'shop_phone'),
    'monthly', (select jsonb_build_object('name', s.name, 'items', case when jsonb_typeof(s.items) = 'array' then jsonb_array_length(s.items) when jsonb_typeof(s.items -> 'paths') = 'array' then jsonb_array_length(s.items -> 'paths') else 0 end, 'remind_day', s.remind_day)
                  from saved_lists s where s.user_id = v_uid order by s.created_at desc limit 1));
end $$;

-- 3. set_order_status: cancelling a list before it is approved also gives its place back, and a list over the limit gives back both.
create or replace function public.set_order_status(p_order_id bigint, p_to text, p_reason text default null) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  r text := public.user_role();
  o orders;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;

  -- who may touch this order at all: its customer, its rider, or staff
  if r = 'customer' and o.user_id <> uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  if r = 'rider' and o.rider_id is distinct from uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  if r not in ('customer','rider','picker','billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;

  if o.status = p_to then return o.status; end if; -- repeated call (rider offline queue): no-op

  if not exists (select 1 from order_transitions t where t.from_status = o.status and t.to_status = p_to and r = any (t.roles)) then
    raise exception 'invalid_transition' using detail = o.status || ' -> ' || p_to || ' as ' || r;
  end if;
  if p_to in ('cancelled','returned') and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required';
  end if;

  update orders set status = p_to where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, p_to, uid, nullif(btrim(p_reason), ''));

  -- cancelling hands the delivery place back
  if p_to = 'cancelled' and o.slot_day is not null and o.status in ('list_received','priced','placed','picking','packed','billed') then
    update slots set booked = greatest(booked - case when o.kind = 'list' and o.item_count > public._setting_num('list_two_places_over', 40) then 2 else 1 end, 0) where day = o.slot_day and part = o.slot_part;
  end if;
  return p_to;
end $$;

-- 4. reorder_product_images: the new order is worked out before anything is written, so repeated use cannot merge two photos.
--    A photo that is not in the list goes after the listed ones.
create or replace function public.reorder_product_images(p_product uuid, p_first_ids bigint[]) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  with photo as (
    select i.sort, i.variant_id, min(x.ord) ord
    from product_images i left join unnest(p_first_ids) with ordinality x(id, ord) on x.id = i.id
    where i.product_id = p_product group by i.sort, i.variant_id
  ), ranked as (
    select sort, variant_id, row_number() over (order by ord nulls last, sort, variant_id) n from photo
  )
  update product_images i set sort = r.n * 10 from ranked r
    where i.product_id = p_product and i.sort = r.sort and i.variant_id is not distinct from r.variant_id;
end $$;

-- 5. apply_stock_move: undoing a pick (an 'in' move that belongs to an order) leaves an untracked item untracked.
create or replace function public.apply_stock_move() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update variants set stock = case new.kind
      when 'in'    then case when stock is null and new.order_id is not null then null else coalesce(stock, 0) + new.qty end
      when 'pick'  then case when stock is null then null else stock - new.qty end
      else new.qty end,
    updated_at = now()
  where id = new.variant_id;
  return new;
end $$;

-- 6. record_payment: a missing amount is zero; before, null skipped the overpaid and reason checks.
create or replace function public.record_payment(p_order_id bigint, p_upi numeric, p_cash numeric, p_reason text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders; due numeric;
begin
  p_upi := coalesce(p_upi, 0); p_cash := coalesce(p_cash, 0);
  if uid is null or public.user_role() <> 'rider' then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.rider_id is distinct from uid then raise exception 'not_your_order' using errcode = '42501'; end if;
  if coalesce(p_upi, 0) < 0 or coalesce(p_cash, 0) < 0 or p_upi <> round(p_upi, 2) or p_cash <> round(p_cash, 2) then raise exception 'bad_amount'; end if;
  if o.status = 'delivered' then
    if o.paid_upi = p_upi and o.paid_cash = p_cash then return jsonb_build_object('order_id', o.id, 'status', 'delivered', 'repeat', true); end if;
    raise exception 'already_recorded';
  end if;
  if o.status <> 'out' then raise exception 'invalid_transition' using detail = o.status || ' -> delivered'; end if;
  due := coalesce(o.final_total, o.est_total);
  if p_upi + p_cash > due then raise exception 'overpaid'; end if;
  if p_upi + p_cash < due and nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'reason_required'; end if;
  update orders set paid_upi = p_upi, paid_cash = p_cash, status = 'delivered' where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'delivered', uid, nullif(btrim(coalesce(p_reason, '')), ''));
  return jsonb_build_object('order_id', o.id, 'status', 'delivered', 'repeat', false);
end $$;

-- 7. The zone for prices and home sections is the default address, never a deleted one.
create or replace function public._cart_quote_core(p_items jsonb, p_zone text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  z zones; lines jsonb := '[]'; promo jsonb := '[]'; gifts jsonb := '[]'; nudges jsonb := '[]';
  subtotal numeric := 0; mrp_total numeric := 0; discount numeric := 0; fee numeric; r record; pr promotions; amt numeric; q int;
begin
  select * into z from zones where code = coalesce(p_zone, (select a.zone from addresses a where a.user_id = auth.uid() and a.deleted_at is null order by a.is_default desc, a.created_at desc limit 1), 'A');
  for r in
    with raw as (
      select i->>'variant_id' vid, greatest(coalesce((i->>'qty')::int, 0), 0) qty, ord
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as t(i, ord)
    ), grouped as (
      select vid, sum(qty)::int qty, min(ord) ord from raw where vid is not null group by vid
    ), known as (
      select g.vid, v.id, v.price, v.mrp, v.available, v.max_qty, v.size_label, p.id product_id, p.name_ta, p.name_en,
             (select url from product_images i where i.product_id = p.id and i.kind = 'thumb' order by sort limit 1) image
      from grouped g
      join variants v on g.vid ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and v.id = g.vid::uuid
      join products p on p.id = v.product_id and p.in_delivery
    )
    select g.vid, g.qty, k.id, k.price, k.mrp, coalesce(k.available, false) available, k.max_qty, k.size_label, k.product_id,
           k.name_ta, k.name_en, k.image
    from grouped g left join known k on k.vid = g.vid order by g.ord
  loop
    if r.id is null then
      lines := lines || jsonb_build_object('variant_id', r.vid, 'product_id', null, 'name_ta', '', 'name_en', '', 'size', '',
                'qty', 0, 'asked_qty', r.qty, 'price', 0, 'mrp', 0, 'available', false, 'line_total', 0, 'issue', 'unavailable', 'image', null);
      continue;
    end if;
    q := least(r.qty, r.max_qty);
    lines := lines || jsonb_build_object('variant_id', r.id, 'product_id', r.product_id, 'name_ta', r.name_ta, 'name_en', r.name_en,
              'size', r.size_label, 'qty', q, 'asked_qty', r.qty, 'price', r.price, 'mrp', r.mrp, 'available', r.available,
              'line_total', case when r.available then r.price * q else 0 end,
              'issue', case when not r.available then 'unavailable' when q < r.qty then 'max_qty' end, 'image', r.image);
    if r.available then subtotal := subtotal + r.price * q; mrp_total := mrp_total + r.mrp * q; end if;
  end loop;

  for pr in select * from promotions where active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) order by id loop
    if pr.kind = 'category_percent' then
      select coalesce(sum((l->>'line_total')::numeric),0) into amt from jsonb_array_elements(lines) l join products p on p.id = (l->>'product_id')::uuid
        where p.category_id = (pr.params->>'category_id')::int or p.category_id in (select id from categories where parent_id = (pr.params->>'category_id')::int);
      amt := least(round(amt * (pr.params->>'percent')::numeric / 100, 2), coalesce((pr.params->>'max_off')::numeric, 1e9));
      if amt > 0 then discount := discount + amt; promo := promo || jsonb_build_object('id', pr.id, 'title_ta', pr.title_ta, 'title_en', pr.title_en, 'amount', amt); end if;
    elsif pr.kind = 'buy_x_get_y' then
      select coalesce(sum((l->>'qty')::int),0), max((l->>'price')::numeric) into q, amt from jsonb_array_elements(lines) l
        where l->>'variant_id' = pr.params->>'variant_id' and (l->>'available')::boolean;
      if q >= (pr.params->>'buy')::int + (pr.params->>'get')::int then
        amt := amt * (q / ((pr.params->>'buy')::int + (pr.params->>'get')::int)) * (pr.params->>'get')::int;
        discount := discount + amt; promo := promo || jsonb_build_object('id', pr.id, 'title_ta', pr.title_ta, 'title_en', pr.title_en, 'amount', amt);
      elsif q > 0 then
        nudges := nudges || jsonb_build_object('promo_id', pr.id, 'kind', 'add_qty', 'qty', (pr.params->>'buy')::int + (pr.params->>'get')::int - q, 'title_en', pr.title_en, 'title_ta', pr.title_ta);
      end if;
    elsif pr.kind = 'free_gift_above' then
      if subtotal >= (pr.params->>'min_subtotal')::numeric then
        gifts := gifts || jsonb_build_object('promo_id', pr.id, 'variant_id', pr.params->>'gift_variant_id', 'title_ta', pr.title_ta, 'title_en', pr.title_en);
      elsif subtotal > 0 then
        nudges := nudges || jsonb_build_object('promo_id', pr.id, 'kind', 'add_amount', 'amount', (pr.params->>'min_subtotal')::numeric - subtotal, 'title_en', pr.title_en, 'title_ta', pr.title_ta);
      end if;
    end if;
  end loop;

  fee := case when subtotal - discount >= z.free_above then 0 else z.fee end;
  return jsonb_build_object(
    'zone', z.code, 'lines', lines, 'subtotal', subtotal, 'mrp_total', mrp_total, 'savings_vs_mrp', mrp_total - subtotal,
    'promotions', promo, 'promo_discount', discount, 'gifts', gifts, 'nudges', nudges,
    'delivery_fee', fee, 'free_delivery_gap', greatest(z.free_above - (subtotal - discount), 0),
    'min_order', z.min_order, 'below_min', (subtotal - discount) < z.min_order,
    'total', subtotal - discount + fee);
end $$;

-- 7b. home_feed: same rule.
create or replace function public.home_feed(p_zone text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s home_sections; out jsonb := '[]'; body jsonb; zone_code text;
begin
  zone_code := coalesce(p_zone, (select a.zone from addresses a where a.user_id = auth.uid() and a.deleted_at is null order by a.is_default desc, a.created_at desc limit 1));
  for s in select * from home_sections where active
             and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
             and (zone_codes is null or zone_code is null or zone_code = any(zone_codes)) order by sort, id loop
    body := case s.kind
      when 'banner_carousel' then (select coalesce(jsonb_agg(jsonb_build_object('image', i.image, 'link', i.link,
              'title_ta', i.title_ta, 'title_en', i.title_en, 'sponsor', i.sponsor) order by i.sort), '[]') from home_section_items i where i.section_id = s.id)
      when 'category_grid' then (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name_ta', c.name_ta, 'name_en', c.name_en, 'image', c.image) order by c.sort), '[]')
              from categories c where c.parent_id is null)
      when 'buy_again' then public.buy_again(s.max_items)
      when 'recently_viewed' then public.recently_viewed(s.max_items)
      when 'kit_rail' then (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'name_ta', k.name_ta, 'name_en', k.name_en, 'items', k.items)), '[]') from kits k where k.active)
      when 'list_photo_cta' then '[]'::jsonb
      when 'offers_rail' then (select coalesce(jsonb_agg(public.item_json(p) order by x.off desc), '[]') from (
              select v.product_id, max((v.mrp - v.price) / v.mrp) off from variants v join products p2 on p2.id = v.product_id
              where p2.in_delivery and v.available and v.mrp > v.price group by v.product_id order by 2 desc limit s.max_items) x join products p on p.id = x.product_id)
      when 'product_rail' then case coalesce(s.rule->>'source','manual')
          when 'manual' then (select coalesce(jsonb_agg(public.item_json(p) order by i.sort), '[]') from home_section_items i join products p on p.id = i.product_id
                              where i.section_id = s.id and p.in_delivery)
          when 'category' then public.category_listing((s.rule->>'category_id')::int, coalesce(s.rule->>'sort','popular'), s.max_items)
          when 'new' then (select coalesce(jsonb_agg(public.item_json(p) order by p.created_at desc), '[]') from (select * from products where in_delivery order by created_at desc limit s.max_items) p)
          else '[]'::jsonb end
    end;
    if s.kind = 'list_photo_cta' or jsonb_array_length(coalesce(body,'[]')) > 0 then   -- hide empty sections (e.g. buy again for new users)
      out := out || jsonb_build_object('id', s.id, 'kind', s.kind, 'title_ta', s.title_ta, 'title_en', s.title_en, 'items', coalesce(body,'[]'));
    end if;
  end loop;
  return out;
end $$;

-- 8. Assigning a rider and editing an order write an event with the unchanged status: no push for those.
create or replace function public.order_events_notify() returns trigger
language plpgsql volatile security definer set search_path = public as $$
begin
  if new.status in ('placed', 'packed', 'out', 'returned', 'delivered', 'priced') and coalesce(new.reason, '') not in ('rider assigned', 'edited by customer') then
    insert into notify_outbox (kind, ref, order_id) values (new.status, new.id::text, new.order_id) on conflict do nothing;
    perform public.notify_kick();
  end if;
  return new;
end $$;

-- 8b. order_detail: 'rider assigned' is a staff note, not a step (it moved the bill time and named the wrong packer).
create or replace function public.order_detail(p_order_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders; show_rider boolean; rp profiles; cp profiles; pk text;
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id and user_id = auth.uid();
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  show_rider := o.status in ('out', 'delivered', 'returned') and o.rider_id is not null;
  if show_rider then select * into rp from profiles where id = o.rider_id; end if;
  select * into cp from profiles where id = o.user_id;
  select p.name into pk from order_events e join profiles p on p.id = e.by_user where e.order_id = o.id and e.status = 'packed' and e.reason is distinct from 'rider assigned' order by e.at desc limit 1;
  return jsonb_build_object(
    'order', jsonb_build_object('id', o.id, 'kind', o.kind, 'status', o.status, 'slot_day', o.slot_day, 'slot_part', o.slot_part,
      'total', coalesce(o.final_total, o.est_total), 'est_total', o.est_total, 'final_total', o.final_total, 'fee', o.fee,
      'paid_upi', o.paid_upi, 'paid_cash', o.paid_cash, 'pay_mode', o.pay_mode, 'list_note', o.list_note, 'shop_note', o.shop_note, 'item_count', o.item_count,
      'bill_no', o.bill_no, 'missing_rule', o.missing_rule, 'created_at', o.created_at,
      'billed_at', (select max(e.at) from order_events e where e.order_id = o.id and e.status = 'billed' and e.reason is distinct from 'rider assigned'),
      'packed_by', pk, 'customer_name', cp.name,
      'village', (select a.village from addresses a where a.id = o.address_id),
      'rating', (select jsonb_build_object('stars', r.stars, 'comment', r.comment) from ratings r where r.order_id = o.id),
      'rider_name', case when show_rider then rp.name end, 'rider_phone', case when show_rider then rp.phone end,
      'shop_phone', (select nullif(value #>> '{}', '') from settings where key = 'shop_phone')),
    'items', coalesce((select jsonb_agg(jsonb_build_object('variant_id', i.variant_id, 'name_ta', p.name_ta, 'name_en', p.name_en, 'size', v.size_label,
        'qty', i.qty, 'picked_qty', i.picked_qty, 'line_status', i.line_status, 'price', i.price, 'mrp', v.mrp,
        'swap_name_ta', sp.name_ta, 'swap_name_en', sp.name_en) order by p.name_en)
      from order_items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id
      left join variants sv on sv.id = i.swap_id left join products sp on sp.id = sv.product_id
      where i.order_id = o.id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'reason', e.reason, 'at', e.at) order by e.at, e.id)
      from order_events e where e.order_id = o.id and e.reason is distinct from 'rider assigned'), '[]'::jsonb));
end $$;

-- 9. record_bill: a photo list has no estimate, so it is compared with the amount the customer approved.
create or replace function public.record_bill(p_order_id bigint, p_bill_no text, p_amount numeric, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); r text := public.user_role(); o orders; bn text := nullif(btrim(coalesce(p_bill_no, '')), '');
  min_diff numeric; pct numeric; flag boolean; other bigint; correcting boolean;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if r not in ('billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  correcting := o.status = 'billed';
  if correcting and r <> 'owner' then raise exception 'not_allowed' using errcode = '42501'; end if;
  if o.status not in ('packed','billed') then raise exception 'invalid_transition' using detail = o.status || ' -> billed'; end if;
  if bn is null then raise exception 'bill_no_required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then raise exception 'bad_amount'; end if;
  select id into other from orders where bill_no = bn and id <> p_order_id limit 1;
  if found then raise exception 'bill_no_taken' using detail = other::text; end if;

  select (value #>> '{}')::numeric into min_diff from settings where key = 'bill_flag_min_diff';
  select (value #>> '{}')::numeric into pct from settings where key = 'bill_flag_pct';
  flag := abs(p_amount - coalesce(o.est_total, o.final_total, 0)) > greatest(coalesce(min_diff, 50), coalesce(o.est_total, o.final_total, 0) * coalesce(pct, 10) / 100);

  update orders set bill_no = bn, final_total = p_amount, bill_flag = flag, status = 'billed' where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'billed', uid,
    case when correcting then format('bill corrected: %s / %s -> %s / %s', o.bill_no, o.final_total, bn, p_amount)
         else nullif(btrim(coalesce(p_note, '')), '') end);
  return jsonb_build_object('order_id', p_order_id, 'bill_no', bn, 'final_total', p_amount, 'flag', flag, 'corrected', correcting);
end $$;

-- 10. edit_order: the blocked check and the first cash order limit of place_order also apply to an edit.
create or replace function public.edit_order(p_order_id bigint, p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); o orders; addr addresses; merged jsonb; q jsonb; l jsonb; wanted int; cap numeric;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if exists (select 1 from profiles where id = uid and blocked) then raise exception 'blocked' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id and user_id = uid for update;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.status <> 'placed' or o.kind <> 'items' then raise exception 'not_editable' using detail = o.status; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) i where coalesce((i->>'qty')::int, 0) < 1) then raise exception 'bad_qty'; end if;
  select * into addr from addresses where id = o.address_id;
  if addr.zone is null then raise exception 'no_zone'; end if;

  select jsonb_agg(jsonb_build_object('variant_id', v, 'qty', n)) into merged
    from (select (i->>'variant_id')::uuid v, sum((i->>'qty')::int) n from jsonb_array_elements(p_items) i group by 1) m;
  select count(*) into wanted from jsonb_array_elements(merged);
  q := public.cart_quote(merged, addr.zone);
  if jsonb_array_length(q->'lines') < wanted then
    raise exception 'unavailable' using detail = (select m->>'variant_id' from jsonb_array_elements(merged) m
      where not exists (select 1 from jsonb_array_elements(q->'lines') x where x->>'variant_id' = m->>'variant_id') limit 1);
  end if;
  for l in select * from jsonb_array_elements(q->'lines') loop
    if l->>'issue' = 'unavailable' then raise exception 'unavailable' using detail = l->>'variant_id'; end if;
    if l->>'issue' = 'max_qty' then raise exception 'max_qty' using detail = l->>'variant_id'; end if;
  end loop;
  if (q->>'below_min')::boolean then raise exception 'below_min' using detail = q->>'min_order'; end if;
  select (value #>> '{}')::numeric into cap from settings where key = 'first_order_cash_cap';
  if o.pay_mode = 'cash' and (q->>'total')::numeric > coalesce(cap, 2000)
     and not exists (select 1 from orders where user_id = uid and id <> p_order_id and status <> 'cancelled') then
    raise exception 'first_order_call' using detail = cap::text;
  end if;

  delete from order_items where order_id = p_order_id;
  insert into order_items (order_id, variant_id, qty, price)
    select p_order_id, (x->>'variant_id')::uuid, (x->>'qty')::int, (x->>'price')::numeric from jsonb_array_elements(q->'lines') x;
  update orders set est_total = (q->>'total')::numeric, fee = (q->>'delivery_fee')::numeric where id = p_order_id;
  insert into order_events (order_id, status, by_user, reason) values (p_order_id, 'placed', uid, 'edited by customer');
  return jsonb_build_object('order_id', p_order_id, 'total', (q->>'total')::numeric, 'fee', (q->>'delivery_fee')::numeric);
end $$;

-- 11. build_search_doc: a product without a category is searchable too, and renaming a category updates its products.
create or replace function public.build_search_doc(p_id uuid) returns void language sql security definer
set search_path = public as $$
  update products p set
    search_doc = public.norm_q(concat_ws(' ', p.name_en, p.name_ta, p.brand, array_to_string(p.aliases,' '),
                   (select string_agg(v.size_label,' ') from variants v where v.product_id = p.id))),
    search_fold = public.fold(concat_ws(' ', p.name_en, array_to_string(p.aliases,' '))),
    name_fold = public.fold(p.name_en),
    brand_fold = public.fold(coalesce(p.brand,'')),
    cat_fold = coalesce((select public.fold(c.name_en) || ' ' || public.norm_q(c.name_ta) from categories c where c.id = p.category_id), '')
  where p.id = p_id
$$;

create or replace function public.trg_categories_search_doc() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.build_search_doc(p.id) from products p where p.category_id = new.id; return null; end $$;
revoke execute on function public.trg_categories_search_doc() from public, anon, authenticated;
drop trigger if exists categories_search_doc on categories;
create trigger categories_search_doc after update of name_en, name_ta on categories
  for each row when ((new.name_en, new.name_ta) is distinct from (old.name_en, old.name_ta)) execute function public.trg_categories_search_doc();
select public.build_search_doc(id) from products where category_id is null;

-- 12. save_product: a repeated SKU, a size with stock history and a repeated supplier give a clear answer instead of a raw database error.
create or replace function public.save_product(p jsonb) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare pid uuid := nullif(p ->> 'id', '')::uuid; uid uuid := auth.uid(); v jsonb; s jsonb; vid uuid; mains int; v_aliases text[];
  keep uuid[] := '{}'; labels text[] := '{}'; lbl text; photos int;
begin
  perform public._owner_only();
  if btrim(coalesce(p ->> 'name_ta', '')) = '' or btrim(coalesce(p ->> 'name_en', '')) = '' then raise exception 'names_required'; end if;
  if p -> 'category_id' is not null and jsonb_typeof(p -> 'category_id') <> 'null' and not exists (select 1 from categories where id = (p ->> 'category_id')::int) then raise exception 'bad_category'; end if;
  if jsonb_typeof(p -> 'variants') is distinct from 'array' or jsonb_array_length(p -> 'variants') = 0 then raise exception 'no_sizes'; end if;
  for v in select * from jsonb_array_elements(p -> 'variants') loop
    lbl := lower(btrim(coalesce(v ->> 'size_label', '')));
    if lbl = '' then raise exception 'no_sizes'; end if;
    if lbl = any(labels) then raise exception 'dup_size'; end if;
    labels := labels || lbl;
    if coalesce((v ->> 'price')::numeric, 0) <= 0 or coalesce((v ->> 'mrp')::numeric, 0) <= 0 then raise exception 'bad_price'; end if;
    if (v ->> 'price')::numeric > (v ->> 'mrp')::numeric then raise exception 'price_over_mrp'; end if;
  end loop;
  select count(*) into mains from jsonb_array_elements(coalesce(p -> 'suppliers', '[]'::jsonb)) x where coalesce((x ->> 'is_main')::boolean, false);
  if mains <> 1 then raise exception 'supplier_main'; end if;
  select coalesce(array_agg(a order by first), '{}') into v_aliases from (
    select lower(btrim(x)) a, min(ord) first from jsonb_array_elements_text(coalesce(p -> 'aliases', '[]'::jsonb)) with ordinality t(x, ord) where btrim(x) <> '' group by lower(btrim(x))) z;
  if coalesce((p ->> 'in_delivery')::boolean, false) then
    select count(distinct sort) into photos from product_images where product_id = pid;
    if pid is null or coalesce(photos, 0) < 2 then raise exception 'photos_needed'; end if;
  end if;

  if pid is null then
    insert into products (name_ta, name_en, brand, aliases, category_id, description, shelf, in_delivery, daily_price, updated_by)
      values (btrim(p ->> 'name_ta'), btrim(p ->> 'name_en'), nullif(btrim(coalesce(p ->> 'brand', '')), ''), v_aliases, nullif(p ->> 'category_id', '')::int,
        nullif(btrim(coalesce(p ->> 'description', '')), ''), nullif(btrim(coalesce(p ->> 'shelf', '')), ''), false, coalesce((p ->> 'daily_price')::boolean, false), uid)
      returning id into pid;
  else
    update products set name_ta = btrim(p ->> 'name_ta'), name_en = btrim(p ->> 'name_en'), brand = nullif(btrim(coalesce(p ->> 'brand', '')), ''), aliases = v_aliases,
      category_id = nullif(p ->> 'category_id', '')::int, description = nullif(btrim(coalesce(p ->> 'description', '')), ''), shelf = nullif(btrim(coalesce(p ->> 'shelf', '')), ''),
      in_delivery = coalesce((p ->> 'in_delivery')::boolean, false), daily_price = coalesce((p ->> 'daily_price')::boolean, false), updated_at = now(), updated_by = uid
      where id = pid;
    if not found then raise exception 'no_such_product' using errcode = 'P0002'; end if;
  end if;

  begin
  for v in select * from jsonb_array_elements(p -> 'variants') loop
    vid := nullif(v ->> 'id', '')::uuid;
    if vid is not null and exists (select 1 from variants where id = vid and product_id = pid) then
      update variants set size_label = btrim(v ->> 'size_label'), sku = nullif(btrim(coalesce(v ->> 'sku', '')), ''), barcode = nullif(btrim(coalesce(v ->> 'barcode', '')), ''),
        mrp = (v ->> 'mrp')::numeric, price = (v ->> 'price')::numeric, max_qty = coalesce((v ->> 'max_qty')::int, max_qty), sort = coalesce((v ->> 'sort')::int, sort), updated_at = now(), updated_by = uid
        where id = vid;
    else
      insert into variants (product_id, size_label, sku, barcode, mrp, price, max_qty, sort, updated_by)
        values (pid, btrim(v ->> 'size_label'), nullif(btrim(coalesce(v ->> 'sku', '')), ''), nullif(btrim(coalesce(v ->> 'barcode', '')), ''), (v ->> 'mrp')::numeric, (v ->> 'price')::numeric,
          coalesce((v ->> 'max_qty')::int, 10), coalesce((v ->> 'sort')::int, 0), uid) returning id into vid;
    end if;
    keep := keep || vid;
  end loop;
  exception when unique_violation then raise exception 'dup_sku';
  end;
  if exists (select 1 from variants x join order_items i on i.variant_id = x.id where x.product_id = pid and x.id <> all(keep)) then raise exception 'size_in_use'; end if;
  begin
    delete from variants where product_id = pid and id <> all(keep);
  exception when foreign_key_violation then raise exception 'size_in_use'; -- stock history, or used as a swap
  end;

  delete from product_suppliers where product_id = pid;
  for s in select * from jsonb_array_elements(p -> 'suppliers') loop
    insert into product_suppliers (product_id, supplier_id, is_main) values (pid, (s ->> 'id')::int, coalesce((s ->> 'is_main')::boolean, false))
      on conflict (product_id, supplier_id) do update set is_main = product_suppliers.is_main or excluded.is_main;
  end loop;
  return pid;
end $$;

-- 13. save_my_name: the name typed on the login screen was never stored (OQ-24). First time only; 2 to 40 letters as on the screen.
create or replace function public.save_my_name(p_name text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')); saved text;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if length(n) < 2 or length(n) > 40 then raise exception 'bad_name'; end if;
  update profiles set name = n where id = uid and btrim(coalesce(name, '')) = '';
  select name into saved from profiles where id = uid;
  return saved;
end $$;
revoke execute on function public.save_my_name(text) from public, anon;
grant execute on function public.save_my_name(text) to authenticated;

-- 14. place_order takes the note typed in the cart (the picker already sees orders.note). A new last argument needs a new
--     function, so the old one is dropped; callers that send no note keep working.
drop function public.place_order(uuid, jsonb, text, text, date, text, text);
create function public.place_order(
  p_address_id uuid, p_items jsonb, p_missing_rule text, p_pay_mode text,
  p_slot_day date default null, p_slot_part text default null, p_key text default null, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r jsonb; n text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 200 then
    raise exception 'too_many_lines' using errcode = '22023', detail = '200';
  end if;
  r := public._place_order_at(p_address_id, p_items, p_missing_rule, p_pay_mode, p_slot_day, p_slot_part, p_key, now());
  if n is not null and not (r->>'repeat')::boolean then update orders set note = n where id = (r->>'order_id')::bigint; end if;
  return r;
end $$;
revoke execute on function public.place_order(uuid, jsonb, text, text, date, text, text, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, text, date, text, text, text) to authenticated;
