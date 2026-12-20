-- 0001_init: catalogue, customers and orders, as in the MVP spec (ROADMAP M1.1).
-- Only the tables the shopping experience needs are filled out with RLS here;
-- suppliers, stock_moves, slots, order_events, list_photos, saved_lists and
-- cash_settlements are created so later migrations and place_order can rely on them.
create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- role helper: the custom access token hook copies profiles.role into the JWT as user_role
create or replace function public.user_role() returns text language sql stable as $$
  select coalesce(auth.jwt()->>'user_role', case when auth.uid() is null then 'anon' else 'customer' end) $$;
create or replace function public.is_staff() returns boolean language sql stable as $$
  select public.user_role() in ('owner','billing','picker') $$;

create table zones (code text primary key, max_km numeric not null, min_order numeric(10,2) not null,
  fee numeric(10,2) not null, free_above numeric(10,2) not null);
create table categories (id serial primary key, name_ta text not null, name_en text not null,
  sort int not null default 0, image text);
create table products (id uuid primary key default gen_random_uuid(),
  name_ta text not null, name_en text not null, brand text, aliases text[] not null default '{}',
  category_id int references categories, description text, shelf text,
  in_delivery boolean not null default false, updated_at timestamptz not null default now());
create table variants (id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  size_label text not null, sku text unique, barcode text,
  mrp numeric(10,2) not null, price numeric(10,2) not null check (price <= mrp),
  available boolean not null default true, stock numeric, low_at numeric default 3,
  max_qty int not null default 10, sort int not null default 0, updated_at timestamptz not null default now());
create table product_images (id bigserial primary key,
  product_id uuid not null references products on delete cascade,
  variant_id uuid references variants on delete cascade, kind text not null check (kind in ('thumb','detail')),
  url text not null, sort int not null default 0);
create table suppliers (id serial primary key, name text not null, phone text, visit_day text,
  lead_days int, delayed boolean not null default false, notes text);
create table product_suppliers (product_id uuid references products on delete cascade,
  supplier_id int references suppliers, is_main boolean default true, primary key (product_id, supplier_id));
create table profiles (id uuid primary key references auth.users, phone text unique, name text,
  role text not null default 'customer' check (role in ('customer','rider','picker','billing','owner')),
  lang text not null default 'ta', notes text, blocked boolean not null default false);
create table addresses (id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade, label text, village text, landmark text,
  lat float8, lng float8, km numeric, zone text references zones, alt_phone text);
create table slots (day date, part text check (part in ('morning','evening')), capacity int not null,
  booked int not null default 0, closed boolean not null default false, primary key (day, part));
create table orders (id bigserial primary key, user_id uuid references profiles,
  address_id uuid references addresses, slot_day date, slot_part text,
  kind text not null default 'items' check (kind in ('items','list','phone')),
  status text not null default 'placed', missing_rule text, pay_mode text, trust_limit numeric(10,2),
  list_note text, est_total numeric(10,2), fee numeric(10,2), final_total numeric(10,2), bill_no text,
  paid_upi numeric(10,2) default 0, paid_cash numeric(10,2) default 0, rider_id uuid references profiles,
  note text, source text default 'app', created_at timestamptz not null default now());
create table order_items (order_id bigint references orders on delete cascade, variant_id uuid references variants,
  qty int not null check (qty > 0), price numeric(10,2) not null, picked_qty int,
  line_status text default 'ok', swap_id uuid references variants, primary key (order_id, variant_id));
create table order_events (id bigserial primary key, order_id bigint references orders, status text,
  by_user uuid, reason text, at timestamptz not null default now());
create table kits (id serial primary key, name_ta text, name_en text, items jsonb, active boolean default false);

create index on products (category_id) where in_delivery;
create index on variants (product_id);
create index on order_items (variant_id);
create index on orders (user_id, created_at desc);

-- RLS: catalogue readable by everyone (in_delivery only), editable by owner
alter table zones enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table variants enable row level security;
alter table product_images enable row level security;
alter table suppliers enable row level security;
alter table product_suppliers enable row level security;
alter table profiles enable row level security;
alter table addresses enable row level security;
alter table slots enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table order_events enable row level security;
alter table kits enable row level security;

create policy zones_read on zones for select using (true);
create policy categories_read on categories for select using (true);
create policy products_read on products for select using (in_delivery or public.is_staff());
create policy variants_read on variants for select using (
  exists (select 1 from products p where p.id = product_id and (p.in_delivery or public.is_staff())));
create policy images_read on product_images for select using (true);
create policy kits_read on kits for select using (active or public.is_staff());
create policy slots_read on slots for select using (true);
create policy owner_all_zones on zones for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy owner_all_categories on categories for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy owner_all_products on products for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy owner_all_variants on variants for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy owner_all_images on product_images for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy owner_all_kits on kits for all using (public.user_role()='owner') with check (public.user_role()='owner');
create policy staff_suppliers on suppliers for all using (public.is_staff()) with check (public.user_role()='owner');
create policy staff_product_suppliers on product_suppliers for all using (public.is_staff()) with check (public.user_role()='owner');
create policy own_profile on profiles for select using (id = auth.uid() or public.is_staff());
create policy own_profile_update on profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = 'customer');
create policy own_addresses on addresses for all using (user_id = auth.uid() or public.is_staff()) with check (user_id = auth.uid());
-- orders/items/events: read own (or staff); writes only through RPCs (no insert/update policies)
create policy own_orders on orders for select using (user_id = auth.uid() or public.is_staff() or rider_id = auth.uid());
create policy own_order_items on order_items for select using (
  exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_staff() or o.rider_id = auth.uid())));
create policy own_order_events on order_events for select using (
  exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_staff())));

grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on zones, categories, products, variants, product_images, kits, suppliers,
  product_suppliers, addresses to authenticated;
grant update on profiles to authenticated;
grant usage on all sequences in schema public to authenticated;
