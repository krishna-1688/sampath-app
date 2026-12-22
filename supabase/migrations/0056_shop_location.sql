-- 0056 (OQ-31, D-032): the shop's own position. Until it is set, save_address refuses every address with shop_location_not_set.
-- Source: the public Google Maps listing "Sampath Supermarket", Siruvachur, Tamil Nadu 621113, read on 22 Dec 2026; named by Krishna.
-- Fills the pair only while both halves are empty: a position set by the owner is never changed, and never mixed with this one.
update settings set value = case key when 'shop_lat' then '11.1885845'::jsonb else '78.869925'::jsonb end
where key in ('shop_lat', 'shop_lng')
  and (select count(*) = 2 and bool_and(nullif(s.value #>> '{}', '') is null) from settings s where s.key in ('shop_lat', 'shop_lng'));
