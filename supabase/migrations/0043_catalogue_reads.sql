-- 0043 (M4.3, M4.4, M4.6, M4.7): reads for the catalogue admin screens and supplier saving.
create or replace function public.admin_categories() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'parent_id', c.parent_id, 'name_ta', c.name_ta, 'name_en', c.name_en, 'sort', c.sort, 'image', c.image,
      'products', (select count(*) from products p where p.category_id = c.id or p.category_id in (select id from categories k where k.parent_id = c.id))) order by coalesce(c.parent_id, c.id), c.parent_id nulls first, c.sort, c.id)
    from categories c), '[]'::jsonb);
end $$;

create or replace function public.admin_product(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pr products;
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into pr from products where id = p_id;
  if not found then raise exception 'no_such_product' using errcode = 'P0002'; end if;
  return jsonb_build_object('product', to_jsonb(pr),
    'variants', coalesce((select jsonb_agg(to_jsonb(v) order by v.sort, v.size_label) from variants v where v.product_id = p_id), '[]'::jsonb),
    'suppliers', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'is_main', ps.is_main) order by ps.is_main desc, s.name)
      from product_suppliers ps join suppliers s on s.id = ps.supplier_id where ps.product_id = p_id), '[]'::jsonb),
    'images', coalesce((select jsonb_agg(to_jsonb(i) order by i.variant_id nulls first, i.sort, i.id) from product_images i where i.product_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.list_suppliers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'phone', s.phone, 'visit_day', s.visit_day, 'lead_days', s.lead_days, 'delayed', s.delayed, 'notes', s.notes,
      'items', (select count(*) from product_suppliers ps where ps.supplier_id = s.id and ps.is_main)) order by s.name) from suppliers s), '[]'::jsonb);
end $$;

create or replace function public.save_supplier(p jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare sid int := nullif(p ->> 'id', '')::int;
begin
  perform public._owner_only();
  if btrim(coalesce(p ->> 'name', '')) = '' then raise exception 'name_required'; end if;
  if sid is null then
    insert into suppliers (name, phone, visit_day, lead_days, notes) values (btrim(p ->> 'name'), nullif(btrim(coalesce(p ->> 'phone', '')), ''), nullif(btrim(coalesce(p ->> 'visit_day', '')), ''),
      nullif(p ->> 'lead_days', '')::int, nullif(btrim(coalesce(p ->> 'notes', '')), '')) returning id into sid;
  else
    update suppliers set name = btrim(p ->> 'name'), phone = case when p ? 'phone' then nullif(btrim(coalesce(p ->> 'phone', '')), '') else phone end,
      visit_day = case when p ? 'visit_day' then nullif(btrim(coalesce(p ->> 'visit_day', '')), '') else visit_day end,
      lead_days = case when p ? 'lead_days' then nullif(p ->> 'lead_days', '')::int else lead_days end,
      notes = case when p ? 'notes' then nullif(btrim(coalesce(p ->> 'notes', '')), '') else notes end where id = sid;
    if not found then raise exception 'no_such_supplier' using errcode = 'P0002'; end if;
  end if;
  return sid;
end $$;

revoke execute on function public.admin_categories(), public.admin_product(uuid), public.list_suppliers(), public.save_supplier(jsonb) from public, anon;
grant execute on function public.admin_categories(), public.admin_product(uuid), public.list_suppliers(), public.save_supplier(jsonb) to authenticated;
