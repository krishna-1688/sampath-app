-- D-029 (code audit): twin of packages/api/test/audit-fixes.test.ts for the parts that depend on real grants and signatures.
begin;
select plan(9);
select ok(not has_table_privilege('anon', 'public.demand_lines', 'select'), 'anon cannot read demand_lines');
select ok(not has_table_privilege('authenticated', 'public.demand_lines', 'select'), 'a signed-in customer cannot read demand_lines');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'public.demand_lines'::regclass), 'demand_lines runs with the rights of the caller');
select ok(not has_function_privilege('anon', 'public.save_my_name(text)', 'execute'), 'anon cannot save a name');
select ok(has_function_privilege('authenticated', 'public.save_my_name(text)', 'execute'), 'a signed-in user can save their name');
select ok(not has_function_privilege('anon', 'public.place_order(uuid,jsonb,text,text,date,text,text,text)', 'execute'), 'anon cannot place an order');
select ok(has_function_privilege('authenticated', 'public.place_order(uuid,jsonb,text,text,date,text,text,text)', 'execute'), 'a signed-in user can place an order');
select is((select count(*)::int from pg_proc where proname = 'place_order' and pronamespace = 'public'::regnamespace), 1, 'only one place_order exists, so calls are not ambiguous');
select has_trigger('public', 'categories', 'categories_search_doc', 'renaming a category refreshes the search text');
select * from finish();
rollback;
