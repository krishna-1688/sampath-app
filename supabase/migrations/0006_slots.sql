-- 0006_slots (M7.3): delivery slots for the next days, created by a daily job; owner edits capacity and closed days.
-- Capacities 25 (morning) and 30 (evening) are the numbers shown in the designs; Monday/Friday caps and holidays
-- are not decided (OQ-06), so the numbers live in `settings` and the owner changes them on the tablet.

create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
alter table settings enable row level security;
create policy settings_read on settings for select using (public.is_staff());
grant select on settings to authenticated;
insert into settings (key, value) values ('slot_capacity_morning', '25'), ('slot_capacity_evening', '30')
  on conflict (key) do nothing;

create table closed_days (day date primary key, reason text);
alter table closed_days enable row level security;
create policy closed_days_read on closed_days for select using (true);
grant select on closed_days to anon, authenticated;

create or replace function public.ist_date(p_now timestamptz default now()) returns date
language sql stable as $$ select (p_now at time zone 'Asia/Kolkata')::date $$;

-- Creates missing slots for p_days days starting today (IST). Safe to run any number of times.
create or replace function public.make_slots(p_days int default 7, p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = public as $$
declare d date := public.ist_date(p_now); n int := 0; v_part text; cap int; r int;
begin
  for i in 0 .. greatest(p_days, 1) - 1 loop
    foreach v_part in array array['morning','evening'] loop
      select (value #>> '{}')::int into cap from settings where key = 'slot_capacity_' || v_part;
      insert into slots (day, part, capacity, closed)
        values (d + i, v_part, coalesce(cap, 0), exists (select 1 from closed_days c where c.day = d + i))
        on conflict (day, part) do nothing;
      get diagnostics r = row_count;
      n := n + r;
    end loop;
  end loop;
  return n;
end $$;

create or replace function public.set_slot_capacity(p_day date, p_part text, p_capacity int) returns void
language plpgsql security definer set search_path = public as $$
declare b int;
begin
  if public.user_role() <> 'owner' then raise exception 'owner only' using errcode = '42501'; end if;
  select booked into b from slots where day = p_day and part = p_part for update;
  if not found then raise exception 'no such slot' using errcode = 'P0002'; end if;
  if p_capacity < b then raise exception 'capacity_below_booked' using errcode = '23514'; end if;
  update slots set capacity = p_capacity where day = p_day and part = p_part;
end $$;

create or replace function public.set_day_closed(p_day date, p_closed boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.user_role() <> 'owner' then raise exception 'owner only' using errcode = '42501'; end if;
  if p_closed then insert into closed_days (day, reason) values (p_day, p_reason) on conflict (day) do update set reason = excluded.reason;
  else delete from closed_days where day = p_day; end if;
  update slots set closed = p_closed where day = p_day;
end $$;

grant execute on function public.set_slot_capacity(date, text, int), public.set_day_closed(date, boolean, text) to authenticated;
revoke execute on function public.make_slots(int, timestamptz) from public, anon, authenticated;

-- 00:05 IST = 18:35 UTC the day before. Skipped where pg_cron is not installed (PGlite, plain Postgres).
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('make-slots', '35 18 * * *', 'select public.make_slots(7)');
  end if;
end $$;
