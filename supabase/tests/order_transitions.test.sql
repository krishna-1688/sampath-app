begin;
select plan(5);

select has_table('public', 'order_transitions', 'order_transitions exists');
select is((select count(*)::int from public.order_transitions), 16, 'has 16 allowed moves');
select ok(not exists (select 1 from public.order_transitions where from_status in ('delivered', 'cancelled')), 'delivered and cancelled are terminal');
select is((select roles from public.order_transitions where from_status = 'placed' and to_status = 'cancelled'),
          array['customer', 'picker', 'billing', 'owner'], 'customer may cancel from placed');
select ok(not exists (select 1 from public.order_transitions where to_status = 'cancelled' and 'customer' = any(roles) and from_status not in ('placed', 'list_received', 'priced')), 'customer cancels only from placed or list states');

select * from finish();
rollback;
