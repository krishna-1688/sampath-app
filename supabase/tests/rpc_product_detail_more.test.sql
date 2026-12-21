-- 0051: product_detail returns description and detail photos. Twin of packages/api/test/product-detail-more.test.ts.
begin;
select plan(3);
select ok(public.product_detail((select id from products where in_delivery limit 1)) ? 'description', 'description key is there');
select ok(jsonb_typeof(public.product_detail((select id from products where in_delivery limit 1)) -> 'images') = 'array', 'images is a list');
select is(public.product_detail((select id from products where not in_delivery limit 1)), null, 'products not for delivery stay hidden');
select * from finish();
rollback;
