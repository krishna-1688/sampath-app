-- 0057 (D-037): live rider position. Twin of packages/api/test/rider-tracking.test.ts.
begin;
select plan(13);
insert into auth.users (id, phone) values
  ('fe300000-0000-4000-8000-000000000001', '+919444990011'), ('fe300000-0000-4000-8000-000000000002', '+919444990012'),
  ('fe300000-0000-4000-8000-000000000003', '+919444990013'), ('fe300000-0000-4000-8000-000000000004', '+919444990014');
update profiles set role = 'rider' where id = 'fe300000-0000-4000-8000-000000000003';
update profiles set role = 'owner' where id = 'fe300000-0000-4000-8000-000000000004';
insert into orders (id, user_id, status, rider_id) values (990000001, 'fe300000-0000-4000-8000-000000000001', 'out', 'fe300000-0000-4000-8000-000000000003');

select ok((select relrowsecurity from pg_class where oid = 'public.rider_positions'::regclass), 'row level security is on');

select set_config('request.jwt.claims', '{"sub":"fe300000-0000-4000-8000-000000000003","role":"authenticated","user_role":"rider"}', true);
set local role authenticated;
select is(public.rider_share_position(11.19, 78.87), true, 'a rider with an order out may share');
select throws_ok($$ select public.rider_share_position(91, 78) $$, 'P0001', 'bad_position', 'a place that is not on earth is refused');
select throws_ok($$ select public.riders_live() $$, '42501', null, 'a rider cannot list the riders');
select throws_ok($$ select * from public.rider_positions $$, '42501', null, 'the table is closed, to riders too');
reset role;

select set_config('request.jwt.claims', '{"sub":"fe300000-0000-4000-8000-000000000001","role":"authenticated","user_role":"customer"}', true);
set local role authenticated;
select is((public.order_rider_position(990000001) ->> 'lat')::float8, 11.19::float8, 'the customer sees the rider of their own order');
select throws_ok($$ select public.rider_share_position(11, 78) $$, '42501', null, 'a customer cannot share a place');
reset role;

select set_config('request.jwt.claims', '{"sub":"fe300000-0000-4000-8000-000000000002","role":"authenticated","user_role":"customer"}', true);
set local role authenticated;
select throws_ok($$ select public.order_rider_position(990000001) $$, 'P0002', null, 'another customer does not');
reset role;

select set_config('request.jwt.claims', '{"sub":"fe300000-0000-4000-8000-000000000004","role":"authenticated","user_role":"owner"}', true);
set local role authenticated;
select ok(public.riders_live() @> '[{"rider_id":"fe300000-0000-4000-8000-000000000003","out":1}]'::jsonb, 'the owner sees who is out');
reset role;

select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$ select public.order_rider_position(990000001) $$, '42501', null, 'nobody signed out sees a rider');
select throws_ok($$ select public.riders_live() $$, '42501', null, 'nobody signed out lists the riders');
reset role;

update orders set status = 'delivered' where id = 990000001;
select is((select count(*)::int from rider_positions where rider_id = 'fe300000-0000-4000-8000-000000000003'), 0, 'the last delivery removes the place');
select set_config('request.jwt.claims', '{"sub":"fe300000-0000-4000-8000-000000000003","role":"authenticated","user_role":"rider"}', true);
set local role authenticated;
select is(public.rider_share_position(11.19, 78.87), false, 'and the phone is told to stop');
reset role;
select * from finish();
rollback;
