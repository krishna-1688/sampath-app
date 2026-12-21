-- D-027 (security audit): carts are at most 200 lines; internal search helpers are closed to the app keys.
begin;
select plan(4);
select throws_ok($$ select public.cart_quote((select jsonb_agg(jsonb_build_object('variant_id', gen_random_uuid(), 'qty', 1)) from generate_series(1, 201))) $$,
  '22023', 'too_many_lines', 'cart_quote refuses 201 lines');
select lives_ok($$ select public.cart_quote((select jsonb_agg(jsonb_build_object('variant_id', gen_random_uuid(), 'qty', 1)) from generate_series(1, 200))) $$, '200 lines still quote');
select ok(not has_function_privilege('anon', 'public.correct_query(text)', 'execute'), 'anon cannot call correct_query');
select ok(not has_function_privilege('authenticated', 'public.item_json(products)', 'execute'), 'users cannot call item_json');
select * from finish();
rollback;
