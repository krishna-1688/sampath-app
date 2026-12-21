-- 0049 (M14.7, design 25): what the Account screen shows about the signed-in customer, in one call.
--  "With us since" is the day of the first order (Asia/Kolkata), null before any order.
--  shop_phone is read from settings (the owner sets it; no document gives the number yet), null until set.
--  monthly is the newest saved list (design 25 "My monthly list"), with its item count and reminder day.
create or replace function public.my_account() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'name', (select name from profiles where id = v_uid),
    'phone', (select phone from profiles where id = v_uid),
    'since', (select to_char(min(created_at) at time zone 'Asia/Kolkata', 'YYYY-MM-DD') from orders where user_id = v_uid),
    'shop_phone', (select nullif(value #>> '{}', '') from settings where key = 'shop_phone'),
    'monthly', (select jsonb_build_object('name', s.name, 'items', jsonb_array_length(s.items), 'remind_day', s.remind_day)
                  from saved_lists s where s.user_id = v_uid order by s.created_at desc limit 1));
end $$;

revoke execute on function public.my_account() from public, anon;
grant execute on function public.my_account() to authenticated;
