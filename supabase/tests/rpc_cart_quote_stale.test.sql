-- 0052: cart_quote marks unknown / non-uuid ids unavailable, ignores negative quantities and returns the line photo.
begin;
select plan(4);
select is(jsonb_array_length(public.cart_quote('[{"variant_id":"v1","qty":1}]'::jsonb)->'lines'), 1, 'a non-uuid id is one line, not an error');
select is(public.cart_quote('[{"variant_id":"00000000-0000-4000-8000-000000000000","qty":2}]'::jsonb)->'lines'->0->>'issue', 'unavailable', 'an unknown id is unavailable');
select ok((public.cart_quote(jsonb_build_array(jsonb_build_object('variant_id', (select v.id from variants v join products p on p.id = v.product_id where p.in_delivery and v.available limit 1), 'qty', -4)))->>'subtotal')::numeric >= 0, 'negative quantity cannot lower the total');
select ok((public.cart_quote(jsonb_build_array(jsonb_build_object('variant_id', (select v.id from variants v join products p on p.id = v.product_id where p.in_delivery limit 1), 'qty', 1)))->'lines'->0) ? 'image', 'lines carry the photo key');
select * from finish();
rollback;
