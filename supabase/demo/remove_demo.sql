-- Removes everything supabase/demo/seed_demo.sql (and the simulation) created. Safe to run twice; run inside one transaction.
-- Demo users: ids de000000-0000-4000-8000-0000000000NN. Demo products: a variant SKU starting 'DEMO-'.
-- Order matters: rows that point at orders / profiles / variants without "on delete cascade" go first.
create temporary table _demo_users on commit drop as
  select id from profiles where id::text like 'de000000-0000-4000-8000-0000000000%';
create temporary table _demo_variants on commit drop as
  select id, product_id from variants where sku like 'DEMO-%';
create temporary table _demo_orders on commit drop as
  select id from orders where user_id in (select id from _demo_users) or rider_id in (select id from _demo_users)
  union select order_id from order_items where variant_id in (select id from _demo_variants) or swap_id in (select id from _demo_variants);

delete from ratings where order_id in (select id from _demo_orders) or user_id in (select id from _demo_users);
-- stock_moves is append-only for everyone (trigger stock_moves_no_change). Only this owner-run demo cleanup lifts it, for
-- these rows, inside this transaction; it is switched back on two lines later. Never copy this into app code.
alter table stock_moves disable trigger stock_moves_no_change;
delete from stock_moves where order_id in (select id from _demo_orders) or variant_id in (select id from _demo_variants);
alter table stock_moves enable trigger stock_moves_no_change;
delete from list_photos where order_id in (select id from _demo_orders) or user_id in (select id from _demo_users);
delete from order_events where order_id in (select id from _demo_orders);
delete from orders where id in (select id from _demo_orders);                -- order_items cascade
delete from cash_settlements where rider_id in (select id from _demo_users);
delete from product_requests where product_id in (select product_id from _demo_variants);
delete from products where id in (select product_id from _demo_variants);  -- variants, images, events, alerts cascade
delete from leads where user_id in (select id from _demo_users);
delete from addresses where user_id in (select id from _demo_users);
delete from profiles where id in (select id from _demo_users);              -- saved lists, device tokens, alerts cascade
delete from auth.users where id in (select id from _demo_users);
