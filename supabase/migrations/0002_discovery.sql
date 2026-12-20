-- 0002_discovery: search, recommendations, merchandising, promotions and cart quote.
-- Design: qcommerce-research/30-architecture.md and 40-search-and-recs.md.
-- All ranking formulas here are our own [P]; none is a copy of a competitor's algorithm.

create extension if not exists pg_trgm;

-- ───────────────────────── catalogue additions ─────────────────────────
alter table categories add column parent_id int references categories;
alter table products add column search_doc text not null default '';
alter table products add column search_fold text not null default '';   -- folded name + aliases (synonyms match here)
alter table products add column name_fold text not null default '';     -- folded English name only
alter table products add column brand_fold text not null default '';    -- folded brand
alter table products add column cat_fold text not null default '';      -- folded leaf category name, English + Tamil
-- word arrays so matching is array work, not regex per row (keeps search under ~50 ms for 2,000 products)
alter table products add column name_words text[] generated always as (string_to_array(name_fold, ' ')) stored;
alter table products add column brand_words text[] generated always as (string_to_array(brand_fold, ' ')) stored;
alter table products add column alias_words text[] generated always as (string_to_array(search_fold, ' ')) stored;
alter table products add column cat_words text[] generated always as (string_to_array(cat_fold, ' ')) stored;
alter table products add column created_at timestamptz not null default now();

-- ───────────────────────── text normalisation ─────────────────────────
-- norm_q: lower case, keep letters/digits (Latin + Tamil block), single spaces.
create or replace function public.norm_q(t text) returns text language sql immutable parallel safe as $$
  select btrim(regexp_replace(regexp_replace(lower(coalesce(t,'')), '[^a-z0-9\u0B80-\u0BFF ]+', ' ', 'g'), '\s+', ' ', 'g'))
$$;

-- fold: makes Tanglish / Hinglish spellings meet. Applied to BOTH documents and queries,
-- so "paal"/"pal", "paruppu"/"parupu", "thuvaram"/"tuvaram", "nallennai"/"nalenai" match.
create or replace function public.fold(t text) returns text language sql immutable parallel safe as $$
  select regexp_replace(                                   -- collapse any doubled letter
           replace(replace(replace(replace(replace(replace(replace(
             public.norm_q(t),
             'zh','l'), 'th','t'), 'dh','d'), 'sh','s'), 'ph','f'), 'ee','i'), 'oo','u'),
           '([a-z])\1+', '\1', 'g')
$$;

-- ───────────────────────── search tables ─────────────────────────
-- Synonyms map a spoken/other-language word to words that appear in product docs.
create table search_synonyms (
  id bigserial primary key,
  term text not null,           -- as customers type it: 'doodh', 'paal', 'பால்', 'cold drink'
  maps_to text not null,        -- words to add to the query: 'milk'
  term_fold text generated always as (public.fold(term)) stored,
  maps_to_words text[] generated always as (string_to_array(public.fold(maps_to), ' ')) stored,
  unique (term, maps_to)
);
create index on search_synonyms (term_fold);

-- Owner overrides for a query: pin a product up (boost > 0) or push it down (boost < 0), without code changes.
create table search_boosts (
  q_fold text not null, product_id uuid not null references products on delete cascade,
  boost numeric not null check (boost between -1 and 1), note text, primary key (q_fold, product_id));

create table search_log (
  id bigserial primary key, user_id uuid, q text not null, q_norm text not null,
  corrected text, results int not null, kind text not null default 'results' check (kind in ('suggest','results')),
  clicked_product uuid, at timestamptz not null default now());
create index on search_log (at desc);
create index on search_log (q_norm);

create table product_requests (                -- "Ask the shop for this" on zero results (cf. Blinkit "Request a product")
  id bigserial primary key, user_id uuid, text text not null check (length(text) between 2 and 120),
  status text not null default 'new' check (status in ('new','added','declined')),
  product_id uuid references products, at timestamptz not null default now());

create table product_events (                  -- views/adds for recently viewed + popularity
  id bigserial primary key, user_id uuid not null, product_id uuid not null references products on delete cascade,
  kind text not null check (kind in ('view','add','search_click')), at timestamptz not null default now());
create index on product_events (user_id, at desc);
create index on product_events (product_id, at desc);

-- Owner-curated "goes with" rules for cold start (no order history yet): dal → rice, tea → sugar/milk.
create table category_affinity (
  from_category int references categories on delete cascade,
  to_category int references categories on delete cascade,
  weight numeric not null default 1, primary key (from_category, to_category));

-- ───────────────────────── merchandising ─────────────────────────
create table home_sections (
  id serial primary key,
  kind text not null check (kind in ('banner_carousel','category_grid','product_rail','buy_again',
        'recently_viewed','kit_rail','offers_rail','list_photo_cta')),
  title_ta text, title_en text,
  rule jsonb not null default '{}',   -- product_rail: {"source":"category","category_id":3,"sort":"popular"} | {"source":"manual"} | {"source":"new"}
  zone_codes text[],                  -- null = all zones
  starts_at timestamptz, ends_at timestamptz,
  sort int not null default 0, max_items int not null default 12, active boolean not null default true);
create table home_section_items (
  id bigserial primary key, section_id int not null references home_sections on delete cascade,
  product_id uuid references products on delete cascade, category_id int references categories on delete cascade,
  image text, link text, title_ta text, title_en text, sponsor text,   -- sponsor shown as "Supported by <brand>"
  sort int not null default 0);

-- ───────────────────────── promotions ─────────────────────────
create table promotions (
  id serial primary key,
  kind text not null check (kind in ('category_percent','buy_x_get_y','free_gift_above')),
  title_ta text not null, title_en text not null,
  params jsonb not null,
  -- category_percent: {"category_id":5,"percent":5,"max_off":50}
  -- buy_x_get_y:      {"variant_id":"…","buy":2,"get":1}            (get units free of the same variant)
  -- free_gift_above:  {"min_subtotal":999,"gift_variant_id":"…"}
  starts_at timestamptz, ends_at timestamptz, active boolean not null default true, sponsor text);

-- ───────────────────────── materialised stats ─────────────────────────
-- Orders that count as real demand.
create or replace view demand_lines as
  select o.id as order_id, o.user_id, o.created_at, v.product_id, oi.variant_id, oi.qty
  from orders o join order_items oi on oi.order_id = o.id join variants v on v.id = oi.variant_id
  where o.status not in ('cancelled');

create materialized view product_stats as
  select p.id as product_id,
         count(distinct d.order_id) filter (where d.created_at > now() - interval '30 days') as orders_30d,
         count(distinct d.order_id) as orders_all,
         coalesce(sum(d.qty) filter (where d.created_at > now() - interval '30 days'),0) as qty_30d
  from products p left join demand_lines d on d.product_id = p.id
  group by p.id;
create unique index on product_stats (product_id);

-- Co-purchase: cosine similarity between products over orders (support >= 2).
create materialized view product_pairs as
  with po as (select distinct order_id, product_id from demand_lines),
  cnt as (select product_id, count(*) n from po group by product_id),
  co as (select a.product_id a, b.product_id b, count(*) n
         from po a join po b on a.order_id = b.order_id and a.product_id <> b.product_id
         group by 1,2 having count(*) >= 2)
  select co.a as product_id, co.b as other_id, co.n as together,
         co.n / sqrt(ca.n::numeric * cb.n) as score
  from co join cnt ca on ca.product_id = co.a join cnt cb on cb.product_id = co.b;
create unique index on product_pairs (product_id, other_id);

create or replace function public.refresh_discovery_stats() returns void language plpgsql security definer
set search_path = public as $$
begin
  refresh materialized view concurrently product_stats;
  refresh materialized view concurrently product_pairs;
end $$;

-- ───────────────────────── search document ─────────────────────────
create or replace function public.build_search_doc(p_id uuid) returns void language sql security definer
set search_path = public as $$
  update products p set
    search_doc = public.norm_q(concat_ws(' ', p.name_en, p.name_ta, p.brand, array_to_string(p.aliases,' '),
                   (select string_agg(v.size_label,' ') from variants v where v.product_id = p.id))),
    search_fold = public.fold(concat_ws(' ', p.name_en, array_to_string(p.aliases,' '))),
    name_fold = public.fold(p.name_en),
    brand_fold = public.fold(coalesce(p.brand,'')),
    cat_fold = public.fold(c.name_en) || ' ' || public.norm_q(c.name_ta)
  from categories c left join categories pc on pc.id = c.parent_id
  where p.id = p_id and c.id = p.category_id
$$;

create or replace function public.trg_products_search_doc() returns trigger language plpgsql as $$
begin
  -- avoid recursion: only rebuild when searchable fields change
  if tg_op = 'INSERT' or (new.name_en, new.name_ta, new.brand, new.aliases, new.category_id)
       is distinct from (old.name_en, old.name_ta, old.brand, old.aliases, old.category_id) then
    perform public.build_search_doc(new.id);
  end if;
  return null;
end $$;
create trigger products_search_doc after insert or update on products
  for each row execute function public.trg_products_search_doc();

create or replace function public.trg_variants_search_doc() returns trigger language plpgsql as $$
begin perform public.build_search_doc(coalesce(new.product_id, old.product_id)); return null; end $$;
create trigger variants_search_doc after insert or update of size_label or delete on variants
  for each row execute function public.trg_variants_search_doc();

create index products_search_fold_trgm on products using gin (search_fold gin_trgm_ops);
create index products_search_doc_trgm on products using gin (search_doc gin_trgm_ops);

-- Vocabulary for "did you mean": every folded word in the catalogue.
create or replace view search_vocab as
  select distinct w as word from products p, unnest(p.alias_words || p.name_words || p.brand_words) w
  where p.in_delivery and length(w) >= 3;

-- ───────────────────────── catalogue item JSON ─────────────────────────
-- One card = one product with all its sizes (kit decision: "search shows the product once").
create or replace function public.item_json(p products) returns jsonb language sql stable security definer
set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name_ta', p.name_ta, 'name_en', p.name_en, 'brand', p.brand, 'category_id', p.category_id,
    'image', (select url from product_images i where i.product_id = p.id and i.kind = 'thumb' order by sort limit 1),
    'available', exists (select 1 from variants v where v.product_id = p.id and v.available),
    'variants', coalesce((select jsonb_agg(jsonb_build_object(
        'id', v.id, 'size', v.size_label, 'price', v.price, 'mrp', v.mrp, 'available', v.available,
        'max_qty', v.max_qty, 'off_pct', case when v.mrp > v.price then round((v.mrp - v.price) * 100 / v.mrp) else 0 end)
        order by v.sort, v.price) from variants v where v.product_id = p.id), '[]'::jsonb))
$$;

-- ───────────────────────── search ─────────────────────────
-- Query expansion: folded query words plus synonym targets.
create or replace function public.expand_query(q text) returns table (word text, from_synonym boolean)
language sql stable security definer set search_path = public as $$
  with qn as (select public.norm_q(q) n, public.fold(q) f),
  words as (select w from qn, regexp_split_to_table(qn.f, ' ') w where w <> ''),
  syn as (
    select public.fold(s.maps_to) m from search_synonyms s, qn
    where s.term_fold = qn.f                                       -- whole phrase: 'cold drink'
       or s.term_fold in (select w from words)                    -- single word: 'paal'
       or (s.term = qn.n)                                          -- Tamil script exact: 'பால்'
       or (length(qn.n) >= 2 and s.term like qn.n || '%' and s.term ~ '[\u0B80-\u0BFF]'))
  select w, false from words
  union
  select x, true from syn, regexp_split_to_table(syn.m, ' ') x where x <> ''
$$;

-- Word-level text match, 0..1, averaged over the query's words. For each query word w:
--   1.00 exact word in name/brand/aliases · 0.85 a name word starts with w (typing "mi" → milk)
--   0.95 a synonym of w is a whole word in the name · 0.60 w (or its synonym) is the category word
--   strict trigram similarity for typos, only for words of 5+ letters, kept if >= 0.45 ("choclate")
-- Query words prepared once per search: folded word + the folded words its synonyms map to.
create or replace function public.query_words(q text) returns table (w text, syn text[])
language sql stable security definer set search_path = public as $$
  select w, coalesce((select array_agg(distinct m) from search_synonyms s, unnest(s.maps_to_words) m where s.term_fold = w), '{}')
  from regexp_split_to_table(public.fold(q), ' ') w where w <> ''
$$;

-- Word-level text match, 0..1, averaged over the query's words. For each query word w:
--   1.00 exact word in name/brand · 0.95 exact word in aliases · 0.85 a word starts with w (typing "mi" → milk)
--   0.95/0.80 a synonym of w is a whole word in the name/aliases · 0.60 w or its synonym is the category word
--   strict trigram similarity for typos, only for words of 5+ letters, kept if >= 0.45 ("choclate")
create or replace function public.word_score(w text, syn text[], name_words text[], alias_words text[], cat_words text[], brand_words text[] default '{}') returns numeric
language sql immutable parallel safe as $$
  select greatest(
    case when w = any(name_words || brand_words) then 1.0 when w = any(alias_words) then 0.95 else 0 end,
    case when length(w) >= 2 and exists (select 1 from unnest(alias_words || name_words || brand_words) x where starts_with(x, w)) then 0.85 else 0 end,
    case when syn && name_words then 0.95 when syn && alias_words then 0.80 else 0 end,
    case when exists (select 1 from unnest(cat_words) x where starts_with(x, w)) or syn && cat_words then 0.60 else 0 end,
    case when length(w) >= 5 then (select coalesce(max(similarity(w, x)),0) * 0.9 from unnest(alias_words || name_words) x where length(x) >= 4 and similarity(w, x) >= 0.45) else 0 end
  )::numeric
$$;

-- Tamil-script queries: match the Tamil name/aliases (search_doc keeps Tamil), plus Tamil synonyms.
create or replace function public.tamil_match(q text, search_doc text, name_fold text, cat_fold text default '') returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(
    case when public.norm_q(q) !~ '[\u0B80-\u0BFF]' then 0
         when search_doc ~ ('(^| )' || public.norm_q(q) || '( |$)') then 1.0
         when search_doc like '%' || public.norm_q(q) || '%' then 0.85
         when cat_fold like '%' || public.norm_q(q) || '%' then 0.6 else 0 end,
    coalesce((select max(case when name_fold ~ ('\m' || m || '\M') then 0.95 else 0 end) from search_synonyms s,
      regexp_split_to_table(public.fold(s.maps_to), ' ') m where s.term = public.norm_q(q)), 0))::numeric
$$;

-- Core scorer. Returns ranked product ids with the parts of the score (for tests and tuning).
--   score = 0.65·text + 0.15·popularity + 0.10·bought-before + 0.10·in-stock      [P] our formula
create or replace function public.search_rank(q text, p_limit int default 20, p_offset int default 0)
returns table (product_id uuid, score numeric, text_score numeric, pop numeric, personal numeric, avail numeric)
language sql stable security definer set search_path = public as $$
  with maxpop as (select greatest(max(orders_30d),1) m from product_stats),
  qw as (select * from public.query_words(q)),
  nq as (select count(*) n from qw),
  -- Cheap prefilter before the per-row scoring functions: a product can only reach text score 0.5 if a query word or one of its
  -- synonyms occurs in its text, its Tamil text contains the query, or (typos) a long query word is similar to one of its words.
  -- Found by the scale test: scoring every row cost ~1.5 s at 2,000 products; with this it is a few ms.
  terms as (select distinct x from qw, unnest(array[qw.w] || qw.syn) x where x <> ''),
  pat as (select string_agg(regexp_replace(x, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g'), '|') re from terms),
  pre as (
    select p.* from products p
    where p.in_delivery and (
          p.search_fold ~ (select re from pat) or p.brand_fold ~ (select re from pat) or p.cat_fold ~ (select re from pat)
       or (public.norm_q(q) ~ '[\u0B80-\u0BFF]' and (p.search_doc like '%' || public.norm_q(q) || '%' or p.cat_fold like '%' || public.norm_q(q) || '%'))
       or exists (select 1 from qw where length(qw.w) >= 5 and word_similarity(qw.w, p.search_fold) >= 0.4))),
  cand as materialized (                       -- materialized: score each candidate once, not once per reference below
    select p.id, greatest(
      (select coalesce(sum(public.word_score(qw.w, qw.syn, p.name_words, p.alias_words, p.cat_words, p.brand_words)),0) / greatest((select n from nq),1) from qw),
      public.tamil_match(q, p.search_doc, p.name_fold, p.cat_fold)) t
    from pre p),
  scored as (
    select c.id, c.t,
      (ln(1 + coalesce(s.orders_30d,0)) / ln(1 + (select m from maxpop)))::numeric as pop,
      (case when auth.uid() is not null and exists (
          select 1 from demand_lines d where d.user_id = auth.uid() and d.product_id = c.id) then 1 else 0 end)::numeric as personal,
      (case when exists (select 1 from variants v where v.product_id = c.id and v.available) then 1 else 0 end)::numeric as avail
    from cand c left join product_stats s on s.product_id = c.id
    where c.t >= 0.5),
  boosted as (
    select sc.*, coalesce((select b.boost from search_boosts b where b.q_fold = public.fold(q) and b.product_id = sc.id), 0) boost
    from scored sc)
  select id, round(0.65*t + 0.15*pop + 0.10*personal + 0.10*avail + boost, 4), round(t,4), round(pop,4), personal, avail
  from boosted
  where boost > -1
  order by avail desc,                         -- in-stock first; sold-out shown greyed at the end
           0.65*t + 0.15*pop + 0.10*personal + 0.10*avail + boost desc, id
  limit p_limit offset p_offset
$$;

-- "Did you mean": closest catalogue word to each unknown query word.
create or replace function public.correct_query(q text) returns text language sql stable security definer
set search_path = public as $$
  with vocab as materialized (select word from search_vocab)   -- build the word list once per call (scale test: 390 ms -> ~15 ms)
  select nullif(string_agg(case
           when exists (select 1 from vocab v where v.word = w) or exists (select 1 from search_synonyms s where s.term_fold = w) then w
           else coalesce((select v.word from vocab v where similarity(v.word, w) >= 0.4 order by similarity(v.word, w) desc, v.word limit 1), w)
         end, ' ' order by ord), public.fold(q))
  from regexp_split_to_table(public.fold(q), ' ') with ordinality as t(w, ord)
$$;

create or replace function public.search_products(q text, p_limit int default 20, p_offset int default 0)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  used text := q; corrected text; items jsonb; n int;
begin
  if length(public.norm_q(q)) = 0 then return jsonb_build_object('query', q, 'items', '[]'::jsonb); end if;
  select coalesce(jsonb_agg(public.item_json(p) || jsonb_build_object('score', r.score) order by r.ord), '[]'), count(*)
    into items, n
    from (select *, row_number() over () ord from public.search_rank(q, p_limit, p_offset)) r join products p on p.id = r.product_id;
  -- label like "Showing results for chocolate" when a query word is unknown but a close catalogue word exists
  corrected := public.correct_query(q);
  if corrected is not null and n > 0 then
    used := corrected;
  elsif n = 0 then                                -- typo fallback: search again with the corrected words
    if corrected is not null then
      used := corrected;
      select coalesce(jsonb_agg(public.item_json(p) || jsonb_build_object('score', r.score) order by r.ord), '[]'), count(*)
        into items, n
        from (select *, row_number() over () ord from public.search_rank(corrected, p_limit, p_offset)) r join products p on p.id = r.product_id;
      if n = 0 then corrected := null; used := q; end if;
    end if;
  end if;
  if p_offset = 0 then
    insert into search_log (user_id, q, q_norm, corrected, results, kind) values (auth.uid(), q, public.norm_q(q), corrected, n, 'results');
  end if;
  return jsonb_build_object('query', q, 'showing_for', used, 'corrected', corrected is not null,
                            'count', n, 'items', items, 'can_request', n = 0);
end $$;

-- Suggestions while typing: products, categories, popular past queries. Small payload for 4G.
create or replace function public.search_suggest(q text) returns jsonb language sql stable security definer
set search_path = public as $$
  with qn as (select public.norm_q(q) n, public.fold(q) f)
  select jsonb_build_object(
    'query', q,
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name_ta', p.name_ta, 'name_en', p.name_en,
                   'image', (select url from product_images i where i.product_id = p.id and i.kind='thumb' order by sort limit 1),
                   'from_price', (select min(price) from variants v where v.product_id = p.id and v.available)) order by r.score desc)
                 from public.search_rank(q, 6) r join products p on p.id = r.product_id), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name_ta', c.name_ta, 'name_en', c.name_en))
                 from (select c.* from categories c, qn
                       where exists (select 1 from public.query_words(q) qw
                                     where public.word_score(qw.w, qw.syn, string_to_array(public.fold(c.name_en),' '), '{}', '{}') >= 0.85)
                          or (qn.n <> '' and c.name_ta like qn.n || '%')
                       order by c.sort limit 2) c), '[]'),
    'queries', coalesce((select jsonb_agg(x.q_norm) from (
                 select l.q_norm from search_log l, qn
                 where l.results > 0 and l.q_norm like qn.n || '%' and l.q_norm <> qn.n and l.at > now() - interval '60 days'
                 group by l.q_norm order by count(*) desc, l.q_norm limit 3) x), '[]'))
  where length((select n from qn)) > 0
$$;

create or replace function public.request_product(p_text text) returns bigint language sql volatile security definer
set search_path = public as $$
  insert into product_requests (user_id, text) values (auth.uid(), btrim(p_text)) returning id
$$;

create or replace function public.log_event(p_kind text, p_product uuid) returns void language sql volatile security definer
set search_path = public as $$
  insert into product_events (user_id, product_id, kind) select auth.uid(), p_product, p_kind where auth.uid() is not null
$$;

-- ───────────────────────── listing ─────────────────────────
create or replace function public.category_listing(p_category int, p_sort text default 'popular', p_limit int default 20, p_offset int default 0)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.item_json(p) order by x.ord), '[]') from (
    select p.id, row_number() over (order by
        (exists (select 1 from variants v where v.product_id = p.id and v.available)) desc,
        case when p_sort = 'price_low' then (select min(price) from variants v where v.product_id = p.id) end asc,
        case when p_sort = 'price_high' then (select max(price) from variants v where v.product_id = p.id) end desc,
        case when p_sort = 'discount' then (select max((mrp-price)/mrp) from variants v where v.product_id = p.id) end desc,
        case when p_sort = 'new' then p.created_at end desc,
        coalesce(s.orders_30d,0) desc, p.name_en) ord
    from products p left join product_stats s on s.product_id = p.id
    where p.in_delivery and (p.category_id = p_category or p.category_id in (select id from categories where parent_id = p_category))
    order by ord limit p_limit offset p_offset) x join products p on p.id = x.id
$$;

-- ───────────────────────── recommendations ─────────────────────────
-- Product page: one item (cf. a product detail endpoint). Hidden if the owner took it off delivery.
create or replace function public.product_detail(p_product uuid) returns jsonb language sql stable security definer
set search_path = public as $$
  select public.item_json(p) from products p where p.id = p_product and p.in_delivery
$$;

-- Similar: same leaf category, close in price, same brand first. (cf. Blinkit "Similar products")
create or replace function public.similar_products(p_product uuid, p_limit int default 8) returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select p.*, (select min(price) from variants v where v.product_id = p.id) price from products p where id = p_product)
  select coalesce(jsonb_agg(public.item_json(p) order by r.rank), '[]') from (
    select p.id, row_number() over (order by
        (p.brand is not distinct from me.brand) desc,
        abs(ln(greatest((select min(price) from variants v where v.product_id = p.id),1) / greatest(me.price,1))) asc,
        coalesce(s.orders_30d,0) desc) rank
    from products p cross join me left join product_stats s on s.product_id = p.id
    where p.in_delivery and p.category_id = me.category_id and p.id <> me.id
      and exists (select 1 from variants v where v.product_id = p.id and v.available)
    limit p_limit) r join products p on p.id = r.id
$$;

-- Bought together: co-purchase pairs; cold start falls back to owner's category affinity + popularity.
create or replace function public.bought_together_ids(p_products uuid[], p_limit int default 8)
returns table (product_id uuid, score numeric, reason text)
language sql stable security definer set search_path = public as $$
  with pairs as (
    select pp.other_id pid, sum(pp.score) sc from product_pairs pp
    where pp.product_id = any(p_products) group by pp.other_id),
  affinity as (
    select p.id pid, max(a.weight) * 0.5 * (0.3 + 0.7 * ln(1 + coalesce(s.orders_30d,0)) / ln(1 + greatest((select max(orders_30d) from product_stats),1))) sc
    from products src join category_affinity a on a.from_category = src.category_id
    join products p on p.category_id = a.to_category left join product_stats s on s.product_id = p.id
    where src.id = any(p_products) group by p.id, s.orders_30d),
  merged as (
    select pid, sum(sc) sc, string_agg(distinct r, ',') reason from (
      select pid, sc, 'pair' r from pairs union all select pid, sc, 'affinity' r from affinity) u group by pid)
  select m.pid, round(m.sc::numeric, 4), m.reason from merged m join products p on p.id = m.pid
  where p.in_delivery and not (m.pid = any(p_products))
    and exists (select 1 from variants v where v.product_id = m.pid and v.available)
  order by m.sc desc, m.pid limit p_limit
$$;

create or replace function public.bought_together(p_product uuid, p_limit int default 8) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.item_json(p) order by b.score desc), '[]')
  from public.bought_together_ids(array[p_product], p_limit) b join products p on p.id = b.product_id
$$;

-- Cart: "You may also need" from everything in the cart.
create or replace function public.cart_suggestions(p_variants uuid[], p_limit int default 10) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.item_json(p) order by b.score desc), '[]')
  from public.bought_together_ids((select array_agg(distinct product_id) from variants where id = any(p_variants)), p_limit) b
  join products p on p.id = b.product_id
$$;

-- Buy again: products this customer buys, most "due" first (days since last / usual gap).
create or replace function public.buy_again(p_limit int default 12) returns jsonb
language sql stable security definer set search_path = public as $$
  with mine as (
    select product_id, count(distinct order_id) n, max(created_at) last_at,
           extract(epoch from (max(created_at) - min(created_at))) / 86400 / greatest(count(distinct order_id) - 1, 1) gap_days
    from demand_lines where user_id = auth.uid() group by product_id),
  ranked as (
    select m.product_id, (extract(epoch from now() - m.last_at) / 86400) / greatest(case when m.n > 1 then m.gap_days else 30 end, 3) due, m.n
    from mine m)
  select coalesce(jsonb_agg(public.item_json(p) || jsonb_build_object('times', r.n) order by r.due desc, r.n desc), '[]')
  from (select * from ranked order by due desc, n desc limit p_limit) r join products p on p.id = r.product_id
  where auth.uid() is not null and p.in_delivery
$$;

create or replace function public.recently_viewed(p_limit int default 10) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.item_json(p) order by r.last_at desc), '[]') from (
    select product_id, max(at) last_at from product_events where user_id = auth.uid() and kind = 'view'
    group by product_id order by max(at) desc limit p_limit) r join products p on p.id = r.product_id
  where p.in_delivery
$$;

-- ───────────────────────── pricing: cart quote ─────────────────────────
-- One function prices a cart for the cart screen; place_order (M3.4) must call it too,
-- so the phone never decides a price. items: [{"variant_id": "...", "qty": 2}, ...]
create or replace function public.cart_quote(p_items jsonb, p_zone text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  z zones; lines jsonb := '[]'; promo jsonb := '[]'; gifts jsonb := '[]'; nudges jsonb := '[]';
  subtotal numeric := 0; mrp_total numeric := 0; discount numeric := 0; fee numeric; r record; pr promotions; amt numeric; q int;
begin
  select * into z from zones where code = coalesce(p_zone, (select a.zone from addresses a where a.user_id = auth.uid() limit 1), 'A');
  for r in
    select v.id, v.price, v.mrp, v.available, v.max_qty, v.size_label, p.id product_id, p.name_ta, p.name_en, p.category_id,
           sum((i->>'qty')::int) qty
    from jsonb_array_elements(p_items) i join variants v on v.id = (i->>'variant_id')::uuid join products p on p.id = v.product_id
    where p.in_delivery group by v.id, p.id
  loop
    q := least(r.qty, r.max_qty);
    lines := lines || jsonb_build_object('variant_id', r.id, 'product_id', r.product_id, 'name_ta', r.name_ta, 'name_en', r.name_en,
              'size', r.size_label, 'qty', q, 'asked_qty', r.qty, 'price', r.price, 'mrp', r.mrp, 'available', r.available,
              'line_total', case when r.available then r.price * q else 0 end,
              'issue', case when not r.available then 'unavailable' when q < r.qty then 'max_qty' end);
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

-- Fillers to cross the free-delivery line: popular, in stock, price in [gap, gap+60], cart-related first.
create or replace function public.free_delivery_fillers(p_gap numeric, p_variants uuid[] default '{}', p_limit int default 8) returns jsonb
language sql stable security definer set search_path = public as $$
  with rel as (select product_id, score from public.bought_together_ids(
                 coalesce((select array_agg(distinct product_id) from variants where id = any(p_variants)), '{}'), 30))
  select coalesce(jsonb_agg(public.item_json(p) || jsonb_build_object('suggested_variant_id', x.variant_id) order by x.rank), '[]') from (
    select f.product_id, f.variant_id, row_number() over (order by coalesce(rel.score,0) desc, coalesce(s.orders_30d,0) desc, f.price) rank
    from (select distinct on (v.product_id) v.product_id, v.id variant_id, v.price
          from variants v join products p on p.id = v.product_id
          where p.in_delivery and v.available and v.price between p_gap and p_gap + 60
            and not exists (select 1 from variants c where c.id = any(p_variants) and c.product_id = v.product_id)
          order by v.product_id, v.price) f
    left join rel on rel.product_id = f.product_id left join product_stats s on s.product_id = f.product_id
    order by rank
    limit p_limit) x join products p on p.id = x.product_id
$$;

-- ───────────────────────── home feed (server-driven) ─────────────────────────
create or replace function public.home_feed(p_zone text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s home_sections; out jsonb := '[]'; body jsonb; zone_code text;
begin
  zone_code := coalesce(p_zone, (select a.zone from addresses a where a.user_id = auth.uid() limit 1));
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

-- ───────────────────────── RLS ─────────────────────────
alter table search_synonyms enable row level security;
alter table search_log enable row level security;
alter table search_boosts enable row level security;
create policy owner_boosts on search_boosts for all using (public.user_role()='owner') with check (public.user_role()='owner');
alter table product_requests enable row level security;
alter table product_events enable row level security;
alter table category_affinity enable row level security;
alter table home_sections enable row level security;
alter table home_section_items enable row level security;
alter table promotions enable row level security;

create policy owner_synonyms on search_synonyms for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy owner_search_log on search_log for select using (public.user_role()='owner');
create policy requests_own on product_requests for select using (user_id = auth.uid() or public.is_staff());
create policy requests_owner on product_requests for update using (public.user_role()='owner') with check (public.user_role()='owner');
create policy events_own on product_events for select using (user_id = auth.uid() or public.user_role()='owner');
create policy affinity_read on category_affinity for select using (true);
create policy affinity_owner on category_affinity for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy sections_read on home_sections for select using (active or public.is_staff());
create policy sections_owner on home_sections for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy section_items_read on home_section_items for select using (true);
create policy section_items_owner on home_section_items for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy promotions_read on promotions for select using (active or public.is_staff());
create policy promotions_owner on promotions for all using (public.user_role()='owner') with check (public.user_role()='owner');

grant select on search_synonyms, search_boosts, search_log, product_requests, product_events, category_affinity,
  home_sections, home_section_items, promotions to anon, authenticated;
grant insert, update, delete on search_synonyms, search_boosts, category_affinity, home_sections, home_section_items, promotions to authenticated;
grant update on product_requests to authenticated;
grant select on product_stats, product_pairs to anon, authenticated;
-- Functions are executable by PUBLIC by default in Postgres: take that away, then grant explicitly.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.norm_q(text), public.fold(text), public.user_role(), public.is_staff(),
  public.item_json(products), public.query_words(text), public.word_score(text,text[],text[],text[],text[],text[]), public.tamil_match(text,text,text,text),
  public.search_rank(text,int,int), public.correct_query(text), public.bought_together_ids(uuid[],int), public.expand_query(text)
  to anon, authenticated;
grant execute on function public.search_products(text,int,int), public.search_suggest(text), public.category_listing(int,text,int,int),
  public.product_detail(uuid),
  public.similar_products(uuid,int), public.bought_together(uuid,int), public.cart_suggestions(uuid[],int),
  public.cart_quote(jsonb,text), public.free_delivery_fillers(numeric,uuid[],int), public.home_feed(text)
  to anon, authenticated;
grant execute on function public.buy_again(int), public.recently_viewed(int), public.log_event(text,uuid), public.request_product(text) to authenticated;

-- Nightly refresh at 02:00 IST (20:30 UTC). pg_cron exists on Supabase; skipped where it is not installed.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('refresh-discovery-stats', '30 20 * * *', 'select public.refresh_discovery_stats()');
  end if;
end $$;
