-- 0003_ops_tables (M2.2): stock moves, list photos, saved lists, cash settlements, device tokens, leads, stock alerts, ratings.
-- Staff and customers write most of these only through RPC functions (security definer), so few direct grants exist.

create table stock_moves (
  id bigserial primary key,
  variant_id uuid not null references variants,
  kind text not null check (kind in ('in','pick','count')),
  qty numeric not null check (qty >= 0),
  order_id bigint references orders,
  supplier_id int references suppliers,
  by_user uuid,
  note text,
  at timestamptz not null default now());
create index on stock_moves (variant_id, at desc);

-- variants.stock follows stock_moves: in adds, pick subtracts, count sets the absolute number.
create or replace function public.apply_stock_move() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update variants set stock = case new.kind
      when 'in'    then coalesce(stock, 0) + new.qty
      when 'pick'  then coalesce(stock, 0) - new.qty
      else new.qty end,
    updated_at = now()
  where id = new.variant_id;
  return new;
end $$;
create trigger stock_moves_apply after insert on stock_moves for each row execute function public.apply_stock_move();

-- Append-only for everyone, owner included.
create or replace function public.forbid_change() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name using errcode = '42501'; end $$;
create trigger stock_moves_no_change before update or delete on stock_moves for each row execute function public.forbid_change();

create table list_photos (
  id uuid primary key default gen_random_uuid(),
  order_id bigint not null references orders on delete cascade,
  user_id uuid not null references profiles,
  path text not null,
  created_at timestamptz not null default now());

create table saved_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  name text not null,
  items jsonb not null default '[]',
  remind_day int check (remind_day between 1 and 28),
  created_at timestamptz not null default now());

create table cash_settlements (
  id bigserial primary key,
  rider_id uuid not null references profiles,
  day date not null,
  expected numeric(10,2) not null,
  received numeric(10,2) not null,
  by_user uuid,
  at timestamptz not null default now());

create table device_tokens (
  user_id uuid not null references profiles on delete cascade,
  token text not null,
  platform text not null default 'android',
  updated_at timestamptz not null default now(),
  primary key (user_id, token));

create table leads (
  id bigserial primary key,
  user_id uuid references profiles,
  phone text,
  village text,
  lat float8, lng float8, km numeric,
  created_at timestamptz not null default now());

create table stock_alerts (
  user_id uuid not null references profiles on delete cascade,
  variant_id uuid not null references variants on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, variant_id));

create table ratings (
  order_id bigint primary key references orders,
  user_id uuid not null references profiles,
  stars int not null check (stars between 1 and 5),
  comment text,
  at timestamptz not null default now());

alter table stock_moves enable row level security;
alter table list_photos enable row level security;
alter table saved_lists enable row level security;
alter table cash_settlements enable row level security;
alter table device_tokens enable row level security;
alter table leads enable row level security;
alter table stock_alerts enable row level security;
alter table ratings enable row level security;

create policy stock_moves_staff_read on stock_moves for select using (public.is_staff());
create policy list_photos_read on list_photos for select using (
  user_id = auth.uid() or public.is_staff()
  or exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy saved_lists_own on saved_lists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy cash_owner on cash_settlements for all using (public.user_role() = 'owner') with check (public.user_role() = 'owner');
create policy tokens_own on device_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy leads_insert on leads for insert with check (user_id = auth.uid());
create policy leads_staff_read on leads for select using (public.is_staff());
create policy alerts_own on stock_alerts for all using (user_id = auth.uid() or public.is_staff()) with check (user_id = auth.uid());
create policy ratings_read on ratings for select using (user_id = auth.uid() or public.is_staff());
create policy ratings_insert on ratings for insert with check (
  user_id = auth.uid()
  and exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid() and o.status = 'delivered'));

grant select on stock_moves, list_photos, cash_settlements, stock_alerts, ratings, leads to authenticated;
grant select, insert, update, delete on saved_lists, device_tokens to authenticated;
grant insert, delete on stock_alerts to authenticated;
grant insert on leads, ratings to authenticated;
grant insert, update, delete on cash_settlements to authenticated;
grant usage on all sequences in schema public to authenticated;
