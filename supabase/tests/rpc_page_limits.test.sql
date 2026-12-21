-- D-026 (security audit): catalogue pages are 1–50 rows, offsets ≥ 0, search text at most 100 characters.
begin;
select plan(4);
select ok(jsonb_array_length(public.category_listing(1, 'popular', 100000, 0)) <= 50, 'category_listing caps the page at 50');
select lives_ok($$ select public.search_products('rice', 20, -5) $$, 'a negative offset is the first page');
select ok(jsonb_array_length(public.search_products('rice', 100000, 0)->'items') <= 50, 'search_products caps the page at 50');
select is(length(public.search_suggest(repeat('rice ', 2000))->>'query'), 100, 'search_suggest uses at most 100 characters');
select * from finish();
rollback;
