-- 0056: the shop position is set. Twin of packages/api/test/shop-location.test.ts.
begin;
select plan(2);
select ok((select (value #>> '{}')::float8 between 8 and 14 from settings where key = 'shop_lat'), 'the shop latitude is set and lies in Tamil Nadu');
select ok((select (value #>> '{}')::float8 between 76 and 81 from settings where key = 'shop_lng'), 'the shop longitude is set and lies in Tamil Nadu');
select * from finish();
rollback;
