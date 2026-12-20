-- 0013 (M6.2): the live "zone and fee" line under the map. Read-only: saves nothing, not even a lead.
create or replace function public.zone_for_pin(p_lat float8, p_lng float8) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare slat float8; slng float8; km numeric; z zones;
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then raise exception 'bad_pin'; end if;
  select nullif(value #>> '{}', '')::float8 into slat from settings where key = 'shop_lat';
  select nullif(value #>> '{}', '')::float8 into slng from settings where key = 'shop_lng';
  if slat is null or slng is null then raise exception 'shop_location_not_set'; end if;
  km := round(public.haversine_km(slat, slng, p_lat, p_lng)::numeric, 3);
  select * into z from zones where km <= max_km order by max_km limit 1;
  if not found then return jsonb_build_object('status', 'not_serviceable', 'km', km); end if;
  return jsonb_build_object('status', 'ok', 'zone', z.code, 'km', km, 'fee', z.fee, 'min_order', z.min_order, 'free_above', z.free_above);
end $$;
revoke execute on function public.zone_for_pin(float8, float8) from public, anon;
grant execute on function public.zone_for_pin(float8, float8) to authenticated;
