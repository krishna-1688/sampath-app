-- pgTAP: search behaviour on the demo seed. Run: supabase test db  (or pg_prove on plain Postgres)
begin;
select plan(14);
set local role anon;

create temp table r on commit drop as select 1;  -- (placeholder to keep psql happy under role switch)

select is((public.search_products('paal')->'items'->0->>'name_en'), 'Toned Milk', 'Tanglish "paal" finds milk first');
select is((public.search_products('பால்')->'items'->0->>'name_en'), 'Toned Milk', 'Tamil script பால் finds milk first');
select is((public.search_products('doodh')->'items'->0->>'name_en'), 'Toned Milk', 'Hindi "doodh" finds milk first');
select is((public.search_products('thuvaram')->'items'->0->>'name_en'), 'Toor Dal', 'spoken name "thuvaram" finds toor dal');
select is((public.search_products('nallenai')->'items'->0->>'name_en'), 'Gingelly Oil', 'spelling variant "nallenai" (nallennai) finds gingelly oil');
select ok((select bool_and(x->>'name_en' like '%Dal') from jsonb_array_elements(public.search_products('paruppu')->'items') x), '"paruppu" returns only dals');
select is((public.search_products('choclate')->>'showing_for'), 'chocolate', 'typo "choclate" is shown as results for "chocolate"');
select is((public.search_products('choclate')->'items'->0->>'name_en'), 'Chocolate Bar', 'typo still finds chocolate');
select is((public.search_products('cold drink')->'items'->0->>'category_id')::int, 8, 'colloquial "cold drink" finds cold drinks');
select ok((public.search_products('xyzqwe')->>'can_request')::boolean, 'nonsense query offers "ask the shop"');
select is((select x->>'name_en' from jsonb_array_elements(public.search_products('paneer')->'items') x order by (x->>'available')::boolean, 1 limit 1), 'Paneer', 'sold-out product is still shown');
select ok((select (x->>'available')::boolean = false from jsonb_array_elements(public.search_products('paneer')->'items') with ordinality t(x,i) order by i desc limit 1), 'sold-out product is ranked last');
select ok(jsonb_array_length(public.search_suggest('pa')->'products') between 1 and 6, 'suggestions return at most 6 products');
reset role;
insert into search_boosts values (public.fold('paal'), (select id from products where name_en='Full Cream Milk'), 0.5, 'test pin');
set local role anon;
select is((public.search_products('paal')->'items'->0->>'name_en'), 'Full Cream Milk', 'owner boost pins a product to the top for one query');
select * from finish();
rollback;
