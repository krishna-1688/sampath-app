-- Security audit, 22 Dec 2026 (D-026). The public catalogue RPCs accepted any page size and any search length,
-- so one anonymous request could rank the whole shop (p_limit 100000) or burn ~16 s of CPU (a 10 000-character query).
-- Same bodies as 0002_discovery.sql, with: pages of 1–50 rows, offsets ≥ 0, search text cut to 100 characters.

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
  limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
$$;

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
    order by ord limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0)) x join products p on p.id = x.id
$$;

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
    limit least(greatest(coalesce(p_limit, 8), 1), 50)) r join products p on p.id = r.id
$$;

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
  order by m.sc desc, m.pid limit least(greatest(coalesce(p_limit, 8), 1), 50)
$$;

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
  from (select * from ranked order by due desc, n desc limit least(greatest(coalesce(p_limit, 8), 1), 50)) r join products p on p.id = r.product_id
  where auth.uid() is not null and p.in_delivery
$$;

create or replace function public.recently_viewed(p_limit int default 10) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.item_json(p) order by r.last_at desc), '[]') from (
    select product_id, max(at) last_at from product_events where user_id = auth.uid() and kind = 'view'
    group by product_id order by max(at) desc limit least(greatest(coalesce(p_limit, 8), 1), 50)) r join products p on p.id = r.product_id
  where p.in_delivery
$$;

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
    limit least(greatest(coalesce(p_limit, 8), 1), 50)) x join products p on p.id = x.product_id
$$;

create or replace function public.search_products(q text, p_limit int default 20, p_offset int default 0)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  used text; corrected text; items jsonb; n int;
begin
  q := left(coalesce(q, ''), 100);                 -- D-026: long texts cost seconds of CPU and fill search_log
  used := q;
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

create or replace function public.search_suggest(q text) returns jsonb language sql stable security definer
set search_path = public as $$
  with qn as (select public.norm_q(left(q, 100)) n, public.fold(left(q, 100)) f)
  select jsonb_build_object(
    'query', left(q, 100),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name_ta', p.name_ta, 'name_en', p.name_en,
                   'image', (select url from product_images i where i.product_id = p.id and i.kind='thumb' order by sort limit 1),
                   'from_price', (select min(price) from variants v where v.product_id = p.id and v.available)) order by r.score desc)
                 from public.search_rank(left(q, 100), 6) r join products p on p.id = r.product_id), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name_ta', c.name_ta, 'name_en', c.name_en))
                 from (select c.* from categories c, qn
                       where exists (select 1 from public.query_words(left(q, 100)) qw
                                     where public.word_score(qw.w, qw.syn, string_to_array(public.fold(c.name_en),' '), '{}', '{}') >= 0.85)
                          or (qn.n <> '' and c.name_ta like qn.n || '%')
                       order by c.sort limit 2) c), '[]'),
    'queries', coalesce((select jsonb_agg(x.q_norm) from (
                 select l.q_norm from search_log l, qn
                 where l.results > 0 and l.q_norm like qn.n || '%' and l.q_norm <> qn.n and l.at > now() - interval '60 days'
                 group by l.q_norm order by count(*) desc, l.q_norm limit 3) x), '[]'))
  where length((select n from qn)) > 0
$$;
