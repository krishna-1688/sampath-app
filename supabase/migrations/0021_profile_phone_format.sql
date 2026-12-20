-- 0021: Supabase Auth stores phones without "+" (919999900005); the app and profiles use E.164 with "+" (+919999900005).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone)
    values (new.id, case when new.phone is null or new.phone like '+%' then new.phone else '+' || new.phone end)
    on conflict (id) do nothing;
  return new;
end $$;
