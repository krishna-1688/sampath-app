-- M14.7 (0049): my_account for the Account screen. Twin of packages/api/test/my-account.test.ts.
begin;
select plan(5);
select set_config('request.jwt.claims', json_build_object('sub', (select id from profiles where role = 'customer' order by phone limit 1), 'role', 'authenticated')::text, true);
set local role authenticated;
select ok((public.my_account() ->> 'phone') = (select phone from profiles where role = 'customer' order by phone limit 1), 'a customer sees their own phone');
select ok(public.my_account() ? 'shop_phone', 'the shop number key is always there (null until the owner sets it)');
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$ select public.my_account() $$, '42501', null, 'anon cannot call my_account');
select ok(public.shop_contact() ? 'phone', 'anon can read the shop number (0050)');
reset role;
select set_config('request.jwt.claims', '', true);
set local role authenticated;
select throws_ok($$ select public.my_account() $$, '42501', null, 'a call with no user is refused');
select * from finish();
rollback;
