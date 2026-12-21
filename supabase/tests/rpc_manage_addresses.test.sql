-- M6.5 (0048): default address, delete rules. Twin of packages/api/test/address-manage.test.ts.
begin;
select plan(5);
insert into settings (key, value) values ('shop_lat', '11.2342'::jsonb), ('shop_lng', '78.8821'::jsonb) on conflict (key) do update set value = excluded.value;
select set_config('request.jwt.claims', json_build_object('sub', (select id from profiles where role = 'customer' order by phone limit 1), 'role', 'authenticated')::text, true);
set local role authenticated;
create temp table t_ids as
  select (public.save_address('home', 'Melur', 'near the temple', 11.2342, 78.8821) ->> 'address_id')::uuid a,
         (public.save_address('parents', 'Melur', 'near the school', 11.2342, 78.8821) ->> 'address_id')::uuid b;
select ok((select count(*) = 1 from jsonb_array_elements(public.my_addresses()) x where (x ->> 'is_default')::boolean), 'exactly one default address');
reset role;
insert into orders (user_id, address_id, status) select (select id from profiles where role = 'customer' order by phone limit 1), b, 'placed' from t_ids;
set local role authenticated;
select throws_ok($$ select public.delete_address((select b from t_ids)) $$, 'P0001', 'address_in_use', 'an address with an open order cannot be deleted');
select lives_ok($$ select public.set_default_address((select b from t_ids)) $$, 'customer picks another default');
select lives_ok($$ select public.delete_address((select a from t_ids)) $$, 'an address with no open order can be deleted');
select ok((select bool_and((x ->> 'is_default')::boolean) from jsonb_array_elements(public.my_addresses()) x), 'what is left is the default');
select * from finish();
rollback;
