-- 0057 (D-037): live rider position during a delivery run.
--  * One row per rider with the newest place only. There is no history.
--  * A place is kept only while the rider has an order that is out; the last delivery removes it.
--  * The table is closed to everybody. The three functions below decide who sees what.

create table public.rider_positions (
  rider_id uuid primary key references profiles (id) on delete cascade,
  lat float8 not null check (lat between -90 and 90),
  lng float8 not null check (lng between -180 and 180),
  at timestamptz not null default now()
);
alter table public.rider_positions enable row level security; -- no policies: nobody reads or writes it directly
revoke all on public.rider_positions from anon, authenticated;

-- The rider's phone calls this every few seconds during a run. False means "stop sharing": nothing is out any more.
create or replace function public.rider_share_position(p_lat float8, p_lng float8) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or public.user_role() is distinct from 'rider' then raise exception 'not_allowed' using errcode = '42501'; end if;
  -- NaN sorts above every number in Postgres, so "between" refuses it as well.
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then raise exception 'bad_position'; end if;
  if not exists (select 1 from orders where rider_id = uid and status = 'out') then
    delete from rider_positions where rider_id = uid;
    return false;
  end if;
  insert into rider_positions (rider_id, lat, lng, at) values (uid, p_lat, p_lng, now())
    on conflict (rider_id) do update set lat = excluded.lat, lng = excluded.lng, at = excluded.at;
  return true;
end $$;

-- An order that leaves "out" (or its rider) takes the place with it when it was the rider's last one out.
create or replace function public.trg_forget_rider_position() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from rider_positions p where p.rider_id = old.rider_id
    and not exists (select 1 from orders o where o.rider_id = old.rider_id and o.status = 'out');
  return null;
end $$;
create trigger orders_forget_rider_position after update of status, rider_id on orders for each row
  when (old.status = 'out' and old.rider_id is not null and (new.status is distinct from 'out' or new.rider_id is distinct from old.rider_id))
  execute function public.trg_forget_rider_position();

-- The customer of the order, only while it is out: where the rider is, how old that is by our clock, and their own house.
create or replace function public.order_rider_position(p_order_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id and user_id = uid;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.status <> 'out' then return null; end if;
  return (select jsonb_build_object('lat', p.lat, 'lng', p.lng, 'seconds_ago', greatest(0, extract(epoch from now() - p.at))::int,
      'house_lat', a.lat, 'house_lng', a.lng)
    from rider_positions p left join addresses a on a.id = o.address_id where p.rider_id = o.rider_id);
end $$;

-- The shop: every rider with an order out, with the newest place when there is one. km is the straight line from the shop.
create or replace function public.riders_live() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare slat float8; slng float8;
begin
  if auth.uid() is null or public.user_role() is null or public.user_role() not in ('billing', 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  select nullif(value #>> '{}', '')::float8 into slat from settings where key = 'shop_lat';
  select nullif(value #>> '{}', '')::float8 into slng from settings where key = 'shop_lng';
  return coalesce((select jsonb_agg(jsonb_build_object('rider_id', r.id, 'name', r.name, 'phone', r.phone, 'out', b.n, 'lat', p.lat, 'lng', p.lng,
      'seconds_ago', case when p.at is not null then greatest(0, extract(epoch from now() - p.at))::int end, 'km', round(public.haversine_km(slat, slng, p.lat, p.lng)::numeric, 1)) order by r.name, r.id)
    from (select rider_id, count(*)::int n from orders where status = 'out' and rider_id is not null group by rider_id) b
    join profiles r on r.id = b.rider_id left join rider_positions p on p.rider_id = r.id), '[]'::jsonb);
end $$;

revoke execute on function public.rider_share_position(float8, float8), public.order_rider_position(bigint), public.riders_live(), public.trg_forget_rider_position() from public, anon, authenticated;
grant execute on function public.rider_share_position(float8, float8), public.order_rider_position(bigint), public.riders_live() to authenticated;
