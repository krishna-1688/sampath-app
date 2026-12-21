-- M5.6 (0047): owner tools for home sections, kits, search words and "asked for". Twin of packages/api/test/merch-admin.test.ts.
begin;
select plan(8);
select set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'user_role', 'owner')::text, true);
set local role authenticated;
select is((select starts_at from home_sections where id = public.save_section('{"kind":"product_rail","title_en":"Pongal","starts_on":"2027-01-10","ends_on":"2027-01-14"}')),
  '2027-01-10 00:00:00+05:30'::timestamptz, 'a section starts at 00:00 IST on its first day');
select is((select ends_at from home_sections where title_en = 'Pongal'), '2027-01-15 00:00:00+05:30'::timestamptz, 'and runs to the end of its last day (next midnight, exclusive)');
select throws_ok($$ select public.save_section('{"kind":"product_rail","starts_on":"2027-01-10","ends_on":"2027-01-09"}') $$, 'P0001', 'bad_dates', 'end before start is refused');
select throws_ok($$ select public.save_kit('{"name_ta":"a","name_en":"b","items":[]}') $$, 'P0001', 'no_items', 'an empty kit is refused');
select lives_ok($$ select public.save_synonym('qwvkit', 'milk') $$, 'owner saves a search word');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'user_role', 'billing')::text, true);
set local role authenticated;
select throws_ok($$ select public.save_synonym('x', 'y') $$, '42501', null, 'billing cannot change search words');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'user_role', 'customer')::text, true);
set local role authenticated;
select throws_ok($$ select public.admin_requests() $$, '42501', null, 'customers cannot read the asked-for list');
reset role;
set local role anon;
select throws_ok($$ select public.save_section('{"kind":"product_rail"}') $$, '42501', null, 'anon cannot save sections');
select * from finish();
rollback;
