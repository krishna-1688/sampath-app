-- 0042 (M4.3-M4.9): catalogue admin rules in Postgres. Only the owner changes the catalogue; staff can read the list.
--  save_product, admin_products, save_category, delete_category, reorder_categories, daily_price_items, save_prices, import_products.
alter table products add column if not exists updated_by uuid;
alter table products add column if not exists daily_price boolean not null default false;
alter table variants add column if not exists updated_by uuid;

create or replace function public._owner_only() returns void language plpgsql stable as $$
begin
  if public.user_role() <> 'owner' then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;

-- Create or update one product with its sizes and suppliers, all in one go.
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
    select count(distinct url) into photos from product_images where product_id = pid;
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
  if exists (select 1 from variants x join order_items i on i.variant_id = x.id where x.product_id = pid and x.id <> all(keep)) then raise exception 'size_in_use'; end if;
  delete from variants where product_id = pid and id <> all(keep);

  delete from product_suppliers where product_id = pid;
  for s in select * from jsonb_array_elements(p -> 'suppliers') loop
    insert into product_suppliers (product_id, supplier_id, is_main) values (pid, (s ->> 'id')::int, coalesce((s ->> 'is_main')::boolean, false));
  end loop;
  return pid;
end $$;

revoke execute on function public.save_product(jsonb) from public, anon;
grant execute on function public.save_product(jsonb) to authenticated;

-- The product list (design A4). p: category, supplier, filter ('all' | 'low' | 'hidden'), q, limit, offset.
create or replace function public.admin_products(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cat int := nullif(p ->> 'category', '')::int; sup int := nullif(p ->> 'supplier', '')::int; f text := coalesce(p ->> 'filter', 'all');
  q text := nullif(btrim(coalesce(p ->> 'q', '')), ''); lim int := least(greatest(coalesce((p ->> 'limit')::int, 50), 1), 500); off int := greatest(coalesce((p ->> 'offset')::int, 0), 0);
  total int; rows jsonb;
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  with hit as (
    select pr.* from products pr
    where (cat is null or pr.category_id = cat or pr.category_id in (select id from categories where parent_id = cat))
      and (sup is null or exists (select 1 from product_suppliers ps where ps.product_id = pr.id and ps.supplier_id = sup))
      and (f <> 'low' or exists (select 1 from variants v where v.product_id = pr.id and v.stock is not null and v.low_at is not null and v.stock <= v.low_at))
      and (f <> 'hidden' or not pr.in_delivery)
      and (q is null or pr.name_en ilike '%' || q || '%' or pr.name_ta ilike '%' || q || '%' or coalesce(pr.brand, '') ilike '%' || q || '%' or exists (select 1 from unnest(pr.aliases) a where a ilike '%' || lower(q) || '%'))),
  page as (select * from hit order by name_en, id limit lim offset off)
  select (select count(*) from hit),
    coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'name_ta', pr.name_ta, 'name_en', pr.name_en, 'brand', pr.brand, 'category_id', pr.category_id, 'in_delivery', pr.in_delivery,
      'daily_price', pr.daily_price, 'updated_at', pr.updated_at, 'updated_by', pr.updated_by,
      'photos', (select count(distinct url) from product_images i where i.product_id = pr.id),
      'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'size_label', v.size_label, 'price', v.price, 'mrp', v.mrp, 'stock', v.stock, 'low_at', v.low_at, 'available', v.available) order by v.sort, v.size_label)
        from variants v where v.product_id = pr.id), '[]'::jsonb)) order by pr.name_en, pr.id) from page pr), '[]'::jsonb)
  into total, rows;
  return jsonb_build_object('total', total, 'rows', rows);
end $$;
revoke execute on function public.admin_products(jsonb) from public, anon;
grant execute on function public.admin_products(jsonb) to authenticated;

-- Categories: two levels only.
create or replace function public.save_category(p jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare cid int := nullif(p ->> 'id', '')::int; par int := nullif(p ->> 'parent_id', '')::int;
begin
  perform public._owner_only();
  if btrim(coalesce(p ->> 'name_ta', '')) = '' or btrim(coalesce(p ->> 'name_en', '')) = '' then raise exception 'names_required'; end if;
  if par is not null then
    if not exists (select 1 from categories where id = par) then raise exception 'no_such_parent'; end if;
    if exists (select 1 from categories where id = par and parent_id is not null) or par = cid then raise exception 'too_deep'; end if;
    if cid is not null and exists (select 1 from categories where parent_id = cid) then raise exception 'too_deep'; end if;
  end if;
  if cid is null then
    insert into categories (name_ta, name_en, parent_id, sort, image) values (btrim(p ->> 'name_ta'), btrim(p ->> 'name_en'), par, coalesce((p ->> 'sort')::int, 0), nullif(p ->> 'image', '')) returning id into cid;
  else
    update categories set name_ta = btrim(p ->> 'name_ta'), name_en = btrim(p ->> 'name_en'), parent_id = par, sort = coalesce((p ->> 'sort')::int, sort), image = coalesce(nullif(p ->> 'image', ''), image) where id = cid;
    if not found then raise exception 'no_such_category' using errcode = 'P0002'; end if;
  end if;
  return cid;
end $$;

create or replace function public.delete_category(p_id integer) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  if exists (select 1 from categories where parent_id = p_id) then raise exception 'has_children'; end if;
  if exists (select 1 from products where category_id = p_id) then raise exception 'category_in_use'; end if;
  delete from categories where id = p_id;
  return found;
end $$;

create or replace function public.reorder_categories(p_ids integer[]) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  update categories c set sort = o.ord::int from unnest(p_ids) with ordinality o(id, ord) where c.id = o.id;
end $$;

-- Today's prices: the daily-price items (vegetables), and saving only the rows that changed.
create or replace function public.daily_price_items() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('variant_id', v.id, 'product_id', p.id, 'name_ta', p.name_ta, 'name_en', p.name_en, 'size_label', v.size_label, 'price', v.price, 'mrp', v.mrp, 'updated_at', v.updated_at) order by p.name_en, v.sort)
    from products p join variants v on v.product_id = p.id where p.daily_price), '[]'::jsonb)
  ;
end $$;

create or replace function public.save_prices(p_rows jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare r jsonb; v variants; n int := 0; np numeric;
begin
  perform public._owner_only();
  for r in select * from jsonb_array_elements(p_rows) loop
    select * into v from variants where id = (r ->> 'variant_id')::uuid;
    if not found then raise exception 'no_such_size'; end if;
    np := (r ->> 'price')::numeric;
    if np is null or np <= 0 then raise exception 'bad_price'; end if;
    if np > v.mrp then raise exception 'price_over_mrp'; end if;
    if np <> v.price then update variants set price = np, updated_at = now(), updated_by = auth.uid() where id = v.id; n := n + 1; end if;
  end loop;
  if n > 0 then insert into settings (key, value) values ('prices_set_at', to_jsonb(now())) on conflict (key) do update set value = excluded.value, updated_at = now(); end if;
  return n;
end $$;

-- Import many products at once: everything or nothing, and a failure says which row (1-based).
create or replace function public.import_products(p_products jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare x jsonb; i int := 0;
begin
  perform public._owner_only();
  for x in select * from jsonb_array_elements(p_products) loop
    i := i + 1;
    begin
      perform public.save_product(x);
    exception when others then
      raise exception '%@%', sqlerrm, i;
    end;
  end loop;
  return i;
end $$;

revoke execute on function public.save_category(jsonb), public.delete_category(integer), public.reorder_categories(integer[]), public.daily_price_items(), public.save_prices(jsonb), public.import_products(jsonb) from public, anon;
grant execute on function public.save_category(jsonb), public.delete_category(integer), public.reorder_categories(integer[]), public.daily_price_items(), public.save_prices(jsonb), public.import_products(jsonb) to authenticated;
revoke execute on function public._owner_only() from public, anon;
