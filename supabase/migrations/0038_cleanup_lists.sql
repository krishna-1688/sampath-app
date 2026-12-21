-- 0038 (M11.7): nightly deletion of list photos 60 days after delivery. The Edge Function `cleanup-lists` deletes the files,
-- then these functions list what is due and remove the rows. Only the service role may call them.
create or replace function public.lists_due_for_cleanup(p_today date default public.ist_date())
returns table (id uuid, path text)
language sql stable security definer set search_path = public as $$
  select id, path from list_photos where delete_after is not null and delete_after < p_today order by delete_after, id;
$$;

create or replace function public.lists_cleanup_done(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from list_photos where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.lists_due_for_cleanup(date) from public, anon, authenticated;
revoke execute on function public.lists_cleanup_done(uuid[]) from public, anon, authenticated;

-- 03:00 IST = 21:30 UTC the day before. Calls the Edge Function with pg_net. Needs two Vault secrets, `project_url` and
-- `service_role_key` (set once in the dashboard, never in code). Skipped where pg_cron / pg_net / vault are not installed.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net')
     and exists (select 1 from pg_extension where extname = 'supabase_vault') then
    perform cron.schedule('cleanup-lists', '30 21 * * *', $cron$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/cleanup-lists',
        headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
        body := '{}'::jsonb)
      where exists (select 1 from vault.decrypted_secrets where name = 'project_url') and exists (select 1 from vault.decrypted_secrets where name = 'service_role_key')
    $cron$);
  end if;
end $$;
