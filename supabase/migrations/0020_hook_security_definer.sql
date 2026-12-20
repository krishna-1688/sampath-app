-- 0020: the access-token hook runs as supabase_auth_admin, which cannot evaluate the profiles policy (0002 revoked
-- execute on user_role()/is_staff() from everyone but the roles that need them). Run the hook as its owner instead:
-- it reads exactly one profile row by the user's own id and returns claims only.
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
