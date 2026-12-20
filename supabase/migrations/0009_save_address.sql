-- 0009_save_address (M6.1): the server works out distance and zone from the pin; the phone never sends km, zone or fee.
-- The shop's own coordinates are NOT in any source document: they live in settings (shop_lat, shop_lng) and stay empty
-- until the owner sets them (OQ-31). Until then save_address refuses with shop_location_not_set.

insert into settings (key, value) values ('shop_lat', 'null'), ('shop_lng', 'null') on conflict (key) do nothing;

create or replace function public.haversine_km(lat1 float8, lng1 float8, lat2 float8, lng2 float8) returns float8
language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))) $$;

-- Customers may not write km, zone or ownership themselves: only the descriptive columns, and only through update.
revoke insert, update on addresses from authenticated;
grant update (label, village, landmark, alt_phone) on addresses to authenticated;

create or replace function public.save_address(p_label text, p_village text, p_landmark text, p_lat float8, p_lng float8, p_alt_phone text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  slat float8; slng float8; km numeric; z zones; aid uuid;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad_pin'; end if;
  select nullif(value #>> '{}', '')::float8 into slat from settings where key = 'shop_lat';
  select nullif(value #>> '{}', '')::float8 into slng from settings where key = 'shop_lng';
  if slat is null or slng is null then raise exception 'shop_location_not_set'; end if;

  km := round(public.haversine_km(slat, slng, p_lat, p_lng)::numeric, 3);
  select * into z from zones where km <= max_km order by max_km limit 1;
  if not found then
    insert into leads (user_id, phone, village, lat, lng, km) values (uid, (select phone from profiles where id = uid), p_village, p_lat, p_lng, km);
    return jsonb_build_object('status', 'not_serviceable', 'km', km);
  end if;

  insert into addresses (user_id, label, village, landmark, lat, lng, km, zone, alt_phone)
    values (uid, p_label, p_village, p_landmark, p_lat, p_lng, km, z.code, p_alt_phone) returning id into aid;
  return jsonb_build_object('status', 'ok', 'address_id', aid, 'zone', z.code, 'km', km, 'fee', z.fee, 'min_order', z.min_order, 'free_above', z.free_above);
end $$;

revoke execute on function public.save_address(text, text, text, float8, float8, text) from public, anon;
grant execute on function public.save_address(text, text, text, float8, float8, text) to authenticated;
