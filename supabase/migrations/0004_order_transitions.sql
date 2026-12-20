-- GENERATED from packages/shared/src/order-status.ts by scripts/gen-transitions-sql.ts. Do not edit by hand.
create table public.order_transitions (
  from_status text not null,
  to_status   text not null,
  roles       text[] not null,
  primary key (from_status, to_status)
);
alter table public.order_transitions enable row level security;
create policy order_transitions_read on public.order_transitions for select to authenticated using (true);

insert into public.order_transitions (from_status, to_status, roles) values
  ('list_received', 'priced', array['billing', 'owner']),
  ('priced', 'placed', array['billing', 'owner']),
  ('list_received', 'cancelled', array['customer', 'billing', 'owner']),
  ('priced', 'cancelled', array['customer', 'billing', 'owner']),
  ('placed', 'picking', array['picker', 'owner']),
  ('picking', 'packed', array['picker', 'owner']),
  ('packed', 'billed', array['billing', 'owner']),
  ('billed', 'out', array['rider', 'owner']),
  ('out', 'delivered', array['rider', 'owner']),
  ('placed', 'cancelled', array['customer', 'picker', 'billing', 'owner']),
  ('picking', 'cancelled', array['picker', 'billing', 'owner']),
  ('packed', 'cancelled', array['picker', 'billing', 'owner']),
  ('billed', 'cancelled', array['picker', 'billing', 'owner']),
  ('out', 'returned', array['rider', 'owner']),
  ('returned', 'placed', array['billing', 'owner']),
  ('returned', 'cancelled', array['billing', 'owner']);
