begin;
select plan(15);
set local role anon;
-- recommendations
select ok(not exists (select 1 from jsonb_array_elements(public.similar_products((select id from products where name_en='Toor Dal'))) x where x->>'name_en' = 'Toor Dal'), 'similar never includes the product itself');
select ok((select bool_and((x->>'category_id')::int = 14) from jsonb_array_elements(public.similar_products((select id from products where name_en='Toor Dal'))) x), 'similar stays in the same category');
select ok((select bool_and((x->>'available')::boolean) from jsonb_array_elements(public.bought_together((select id from products where name_en='Toor Dal'))) x), 'bought-together shows only in-stock items');
select ok(exists (select 1 from jsonb_array_elements(public.bought_together((select id from products where name_en='Toor Dal'))) x where x->>'name_en' in ('Ponni Boiled Rice','Sambar Powder','Tamarind')), 'toor dal pairs with sambar ingredients');
select ok(not exists (select 1 from jsonb_array_elements(public.cart_suggestions(array(select id from variants where product_id=(select id from products where name_en='Tea Powder')))) x where x->>'name_en'='Tea Powder'), 'cart suggestions exclude items already in the cart');
-- cart quote
create temp table q on commit drop as select public.cart_quote(
  (select jsonb_agg(jsonb_build_object('variant_id', v.id, 'qty', case when p.name_en='Sugar' then 50 else 4 end))
   from variants v join products p on p.id=v.product_id
   where (p.name_en='Bath Soap' and v.size_label='100 g') or (p.name_en='Sunflower Oil' and v.size_label='5 L') or p.name_en='Paneer'
      or (p.name_en='Sugar' and v.size_label='1 kg')), 'B') j;
select is((select (l->>'line_total')::numeric from q, jsonb_array_elements(j->'lines') l where l->>'name_en'='Paneer'), 0::numeric, 'unavailable line is not charged');
select is((select l->>'issue' from q, jsonb_array_elements(j->'lines') l where l->>'name_en'='Sugar'), 'max_qty', 'quantity above max_qty is clamped and flagged');
select is((select (j->>'subtotal')::numeric from q), (4*745 + 4*36 + 10*46)::numeric, 'subtotal uses server prices');
select is((select (p->>'amount')::numeric from q, jsonb_array_elements(j->'promotions') p where p->>'title_en' like '5%% off%'), 50::numeric, 'category percent promo is capped at max_off');
select is((select (p->>'amount')::numeric from q, jsonb_array_elements(j->'promotions') p where p->>'title_en' like 'Bath soap%'), 36::numeric, 'buy 3 get 1: 4 soaps give one free');
select is((select (j->>'delivery_fee')::numeric from q), 0::numeric, 'big basket gets free delivery');
select ok((select jsonb_array_length(j->'gifts') = 1 from q), 'free gift above ₹999 is added');
select is((public.cart_quote((select jsonb_agg(jsonb_build_object('variant_id', id, 'qty', 1)) from variants where sku='SP0000'), 'B')->>'free_delivery_gap')::numeric, 800 - 58::numeric, 'free-delivery gap = zone free_above - subtotal');
select is((public.product_detail((select product_id from variants where sku='SP0000'))->>'name_en'), 'Ponni Boiled Rice', 'product_detail returns the item');
select is(public.product_detail((select id from products where name_en='Ponni Boiled Rice') ) is null, false, 'product_detail finds in-delivery items by id');
select * from finish();
rollback;
