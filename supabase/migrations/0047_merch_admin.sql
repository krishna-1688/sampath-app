-- 0047 (M5.6): owner tools for the home screen (D-004), kits, search synonyms and boosts, and the "asked for" list.
--  Section dates are whole days in Asia/Kolkata: starts_on 00:00 IST to the end of ends_on (stored as the next midnight, exclusive,
--  which matches home_feed's `ends_at > now()`).
--  Kit items are [{variant_id, qty}] (OQ-46). A size counts as sold out when it is switched off, its product is not in delivery,
--  or it has a stock figure at or below zero.

create or replace function public._ist_day_start(d date) returns timestamptz language sql immutable as $$
  select (d::timestamp) at time zone 'Asia/Kolkata'
$$;

-- ───────────── home sections ─────────────
create or replace function public.zone_codes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(code order by max_km, code) from zones), '[]'::jsonb);
end $$;

create or replace function public.admin_sections() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'title_ta', s.title_ta, 'title_en', s.title_en, 'rule', s.rule,
      'zone_codes', s.zone_codes, 'sort', s.sort, 'max_items', s.max_items, 'active', s.active,
      'starts_on', to_char(s.starts_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD'),
      'ends_on', to_char((s.ends_at at time zone 'Asia/Kolkata') - interval '1 day', 'YYYY-MM-DD'),
      'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'product_id', i.product_id, 'category_id', i.category_id, 'image', i.image, 'link', i.link,
          'title_ta', i.title_ta, 'title_en', i.title_en, 'sponsor', i.sponsor, 'name_en', p.name_en, 'name_ta', p.name_ta) order by i.sort, i.id)
        from home_section_items i left join products p on p.id = i.product_id where i.section_id = s.id), '[]'::jsonb))
    order by s.sort, s.id) from home_sections s), '[]'::jsonb);
end $$;

create or replace function public.save_section(p jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare sid int := nullif(p ->> 'id', '')::int; d1 date := nullif(p ->> 'starts_on', '')::date; d2 date := nullif(p ->> 'ends_on', '')::date;
  zones text[]; it jsonb; n int := 0;
begin
  perform public._owner_only();
  if coalesce(p ->> 'kind', '') not in ('banner_carousel','category_grid','product_rail','buy_again','recently_viewed','kit_rail','offers_rail','list_photo_cta') then
    raise exception 'bad_kind'; end if;
  if d1 is not null and d2 is not null and d2 < d1 then raise exception 'bad_dates'; end if;
  if jsonb_typeof(p -> 'zone_codes') = 'array' and jsonb_array_length(p -> 'zone_codes') > 0 then
    zones := array(select jsonb_array_elements_text(p -> 'zone_codes'));
    if exists (select 1 from unnest(zones) z where not exists (select 1 from zones x where x.code = z)) then raise exception 'bad_zone'; end if;
  end if;
  if sid is null then
    insert into home_sections (kind, title_ta, title_en, rule, zone_codes, starts_at, ends_at, sort, max_items, active)
    values (p ->> 'kind', nullif(btrim(coalesce(p ->> 'title_ta', '')), ''), nullif(btrim(coalesce(p ->> 'title_en', '')), ''), coalesce(p -> 'rule', '{}'::jsonb), zones,
      case when d1 is null then null else public._ist_day_start(d1) end, case when d2 is null then null else public._ist_day_start(d2 + 1) end,
      coalesce(nullif(p ->> 'sort', '')::int, (select coalesce(max(sort), 0) + 1 from home_sections)), coalesce(nullif(p ->> 'max_items', '')::int, 12), coalesce((p ->> 'active')::boolean, true))
    returning id into sid;
  else
    update home_sections set kind = p ->> 'kind', title_ta = nullif(btrim(coalesce(p ->> 'title_ta', '')), ''), title_en = nullif(btrim(coalesce(p ->> 'title_en', '')), ''),
      rule = coalesce(p -> 'rule', rule), zone_codes = zones,
      starts_at = case when d1 is null then null else public._ist_day_start(d1) end, ends_at = case when d2 is null then null else public._ist_day_start(d2 + 1) end,
      sort = coalesce(nullif(p ->> 'sort', '')::int, sort), max_items = coalesce(nullif(p ->> 'max_items', '')::int, max_items), active = coalesce((p ->> 'active')::boolean, active)
    where id = sid;
    if not found then raise exception 'no_such_section' using errcode = 'P0002'; end if;
  end if;
  if p ? 'items' then
    delete from home_section_items where section_id = sid;
    for it in select * from jsonb_array_elements(coalesce(p -> 'items', '[]'::jsonb)) loop
      insert into home_section_items (section_id, product_id, category_id, image, link, title_ta, title_en, sponsor, sort)
      values (sid, nullif(it ->> 'product_id', '')::uuid, nullif(it ->> 'category_id', '')::int, nullif(it ->> 'image', ''), nullif(it ->> 'link', ''),
        nullif(it ->> 'title_ta', ''), nullif(it ->> 'title_en', ''), nullif(it ->> 'sponsor', ''), n);
      n := n + 1;
    end loop;
  end if;
  return sid;
end $$;

create or replace function public.delete_section(p_id int) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  delete from home_sections where id = p_id;
  return found;
end $$;

create or replace function public.reorder_sections(p_ids int[]) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  update home_sections s set sort = x.ord from unnest(p_ids) with ordinality x(id, ord) where s.id = x.id;
end $$;

-- ───────────── kits ─────────────
create or replace function public.admin_kits() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name_ta', k.name_ta, 'name_en', k.name_en, 'active', coalesce(k.active, false),
      'items', coalesce((select jsonb_agg(jsonb_build_object('variant_id', v.id, 'qty', (e ->> 'qty')::int, 'name_ta', p.name_ta, 'name_en', p.name_en, 'size_label', v.size_label, 'price', v.price))
        from jsonb_array_elements(coalesce(k.items, '[]'::jsonb)) e join variants v on v.id = (e ->> 'variant_id')::uuid join products p on p.id = v.product_id), '[]'::jsonb))
    order by k.id) from kits k), '[]'::jsonb);
end $$;

create or replace function public.save_kit(p jsonb) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare kid int := nullif(p ->> 'id', '')::int; items jsonb := coalesce(p -> 'items', '[]'::jsonb); e jsonb; clean jsonb := '[]';
begin
  perform public._owner_only();
  if btrim(coalesce(p ->> 'name_ta', '')) = '' or btrim(coalesce(p ->> 'name_en', '')) = '' then raise exception 'names_required'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 then raise exception 'no_items'; end if;
  for e in select * from jsonb_array_elements(items) loop
    if coalesce(nullif(e ->> 'qty', '')::int, 0) < 1 then raise exception 'bad_qty'; end if;
    if not exists (select 1 from variants where id = nullif(e ->> 'variant_id', '')::uuid) then raise exception 'no_such_size'; end if;
    clean := clean || jsonb_build_object('variant_id', e ->> 'variant_id', 'qty', (e ->> 'qty')::int);
  end loop;
  if kid is null then
    insert into kits (name_ta, name_en, items, active) values (btrim(p ->> 'name_ta'), btrim(p ->> 'name_en'), clean, coalesce((p ->> 'active')::boolean, false)) returning id into kid;
  else
    update kits set name_ta = btrim(p ->> 'name_ta'), name_en = btrim(p ->> 'name_en'), items = clean, active = coalesce((p ->> 'active')::boolean, active) where id = kid;
    if not found then raise exception 'no_such_kit' using errcode = 'P0002'; end if;
  end if;
  return kid;
end $$;

create or replace function public.delete_kit(p_id int) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  delete from kits where id = p_id;
  return found;
end $$;

-- "Add kit": the sizes that can be added now, and the ones skipped (sold out), so the app can say which.
create or replace function public.kit_add_lines(p_kit int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare k kits;
begin
  select * into k from kits where id = p_kit and coalesce(active, false);
  if not found then raise exception 'no_such_kit' using errcode = 'P0002'; end if;
  return (with x as (
      select e.ord, (e.v ->> 'variant_id')::uuid vid, (e.v ->> 'qty')::int qty, v.id is not null and v.available and p.in_delivery and (v.stock is null or v.stock > 0) ok,
             p.name_ta, p.name_en, v.size_label, v.max_qty
      from jsonb_array_elements(coalesce(k.items, '[]'::jsonb)) with ordinality e(v, ord)
      left join variants v on v.id = (e.v ->> 'variant_id')::uuid left join products p on p.id = v.product_id)
    select jsonb_build_object(
      'lines', coalesce((select jsonb_agg(jsonb_build_object('variant_id', vid, 'qty', least(qty, coalesce(max_qty, qty))) order by ord) from x where ok), '[]'::jsonb),
      'skipped', coalesce((select jsonb_agg(jsonb_build_object('variant_id', vid, 'name_ta', name_ta, 'name_en', name_en, 'size_label', size_label) order by ord) from x where not ok), '[]'::jsonb)));
end $$;

-- ───────────── synonyms and boosts ─────────────
create or replace function public.admin_synonyms() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'term', s.term, 'maps_to', s.maps_to) order by s.term, s.maps_to) from search_synonyms s), '[]'::jsonb);
end $$;

create or replace function public.save_synonym(p_term text, p_maps_to text) returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare t text := lower(btrim(coalesce(p_term, ''))); m text := lower(btrim(coalesce(p_maps_to, ''))); sid bigint;
begin
  perform public._owner_only();
  if t = '' or m = '' then raise exception 'term_required'; end if;
  insert into search_synonyms (term, maps_to) values (t, m) on conflict (term, maps_to) do nothing returning id into sid;
  if sid is null then select id into sid from search_synonyms where term = t and maps_to = m; end if;
  return sid;
end $$;

create or replace function public.delete_synonym(p_id bigint) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  delete from search_synonyms where id = p_id;
  return found;
end $$;

create or replace function public.admin_boosts() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('q', b.q_fold, 'product_id', b.product_id, 'boost', b.boost, 'note', b.note, 'name_en', p.name_en, 'name_ta', p.name_ta)
    order by b.q_fold, b.boost desc) from search_boosts b join products p on p.id = b.product_id), '[]'::jsonb);
end $$;

create or replace function public.save_boost(p_q text, p_product uuid, p_boost numeric, p_note text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  if public.fold(coalesce(p_q, '')) = '' then raise exception 'term_required'; end if;
  if p_boost is null or p_boost < -1 or p_boost > 1 then raise exception 'bad_boost'; end if;
  if not exists (select 1 from products where id = p_product) then raise exception 'no_such_product'; end if;
  insert into search_boosts (q_fold, product_id, boost, note) values (public.fold(p_q), p_product, p_boost, nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (q_fold, product_id) do update set boost = excluded.boost, note = excluded.note;
end $$;

create or replace function public.delete_boost(p_q text, p_product uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public._owner_only();
  delete from search_boosts where q_fold = public.fold(p_q) and product_id = p_product;
  return found;
end $$;

-- ───────────── "asked for" ─────────────
-- asked: open "Ask the shop" requests grouped by text (any case); searched: searches with no results in the last 30 days.
create or replace function public.admin_requests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'asked', coalesce((select jsonb_agg(jsonb_build_object('text', x.text, 'n', x.n, 'last_at', x.last_at) order by x.last_at desc) from (
        select (array_agg(btrim(r.text) order by r.at desc))[1] text, count(*)::int n, max(r.at) last_at
        from product_requests r where r.status = 'new' group by lower(btrim(r.text))) x), '[]'::jsonb),
    'searched', coalesce((select jsonb_agg(jsonb_build_object('q', x.q, 'n', x.n, 'last_at', x.last_at) order by x.n desc, x.last_at desc) from (
        select l.q_norm q, count(*)::int n, max(l.at) last_at from search_log l
        where l.results = 0 and l.kind = 'results' and l.at > now() - interval '30 days' group by l.q_norm order by count(*) desc limit 50) x), '[]'::jsonb));
end $$;

create or replace function public.resolve_requests(p_text text, p_status text, p_product uuid) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  perform public._owner_only();
  if p_status not in ('added', 'declined') then raise exception 'bad_status'; end if;
  update product_requests set status = p_status, product_id = p_product where status = 'new' and lower(btrim(text)) = lower(btrim(p_text));
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.zone_codes(), public.admin_sections(), public.save_section(jsonb), public.delete_section(int), public.reorder_sections(int[]),
  public.admin_kits(), public.save_kit(jsonb), public.delete_kit(int), public.admin_synonyms(), public.save_synonym(text, text), public.delete_synonym(bigint),
  public.admin_boosts(), public.save_boost(text, uuid, numeric, text), public.delete_boost(text, uuid), public.admin_requests(), public.resolve_requests(text, text, uuid) from public, anon;
grant execute on function public.zone_codes(), public.admin_sections(), public.save_section(jsonb), public.delete_section(int), public.reorder_sections(int[]),
  public.admin_kits(), public.save_kit(jsonb), public.delete_kit(int), public.admin_synonyms(), public.save_synonym(text, text), public.delete_synonym(bigint),
  public.admin_boosts(), public.save_boost(text, uuid, numeric, text), public.delete_boost(text, uuid), public.admin_requests(), public.resolve_requests(text, text, uuid) to authenticated;
grant execute on function public.kit_add_lines(int) to anon, authenticated;
