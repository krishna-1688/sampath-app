-- 0039 (M11.6): read, delete and set the reminder day of my saved monthly lists. Saving is save_monthly_list (0034).
-- The photos of a saved list live under {user}/saved/..., which is not in list_photos, so the nightly cleanup never removes them.
create or replace function public.my_saved_lists() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'paths', coalesce(s.items -> 'paths', '[]'::jsonb),
      'note', s.items ->> 'note', 'remind_day', s.remind_day, 'created_at', s.created_at) order by s.created_at desc, s.id)
    from saved_lists s where s.user_id = uid), '[]'::jsonb);
end $$;

create or replace function public.delete_saved_list(p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  delete from saved_lists where id = p_id and user_id = uid;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function public.set_list_reminder(p_id uuid, p_day int) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_day is not null and p_day not between 1 and 28 then raise exception 'bad_day'; end if;
  update saved_lists set remind_day = p_day where id = p_id and user_id = uid;
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke execute on function public.my_saved_lists() from public, anon;
revoke execute on function public.delete_saved_list(uuid) from public, anon;
revoke execute on function public.set_list_reminder(uuid, int) from public, anon;
grant execute on function public.my_saved_lists() to authenticated;
grant execute on function public.delete_saved_list(uuid) to authenticated;
grant execute on function public.set_list_reminder(uuid, int) to authenticated;
