-- M14.7g: cart_quote answers for every line the phone sends.
--  * An id that is not a uuid, or a variant that no longer exists / is not in delivery, comes back as an unavailable line
--    (it used to raise on a non-uuid and silently drop unknown ids, so a stale cart could not be quoted or fixed).
--  * Each line carries the product's thumbnail for the cart page (design 14).
-- place_order / edit_order / phone_order already refuse a line whose issue is 'unavailable', so they keep refusing.
create or replace function public.cart_quote(p_items jsonb, p_zone text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  z zones; lines jsonb := '[]'; promo jsonb := '[]'; gifts jsonb := '[]'; nudges jsonb := '[]';
  subtotal numeric := 0; mrp_total numeric := 0; discount numeric := 0; fee numeric; r record; pr promotions; amt numeric; q int;
begin
  select * into z from zones where code = coalesce(p_zone, (select a.zone from addresses a where a.user_id = auth.uid() limit 1), 'A');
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
