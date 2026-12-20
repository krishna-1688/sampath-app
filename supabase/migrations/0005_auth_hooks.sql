-- 0005_auth_hooks (M2.4): role in the JWT, and a profile for every new auth user.
-- Signature per https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook : one jsonb in, jsonb out,
-- called by supabase_auth_admin. Enabled in supabase/config.toml.

create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  uid uuid := coalesce(nullif(event->>'user_id', ''), nullif(event->'claims'->>'sub', ''))::uuid;
  claims jsonb := coalesce(event->'claims', '{}'::jsonb);
  p record;
begin
  select role, blocked into p from public.profiles where id = uid;
  claims := jsonb_set(claims, '{user_role}', to_jsonb(coalesce(p.role, 'customer')));
  claims := jsonb_set(claims, '{blocked}', to_jsonb(coalesce(p.blocked, false)));
  return jsonb_set(event, '{claims}', claims);
end $$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select on public.profiles to supabase_auth_admin;

-- A new phone sign-in gets a customer profile; staff and riders are promoted by the owner afterwards.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
