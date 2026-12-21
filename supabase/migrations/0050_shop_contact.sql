-- 0050 (M14.7, designs 2, 7, 10, 25): the shop's phone number for "Call the shop", before sign-in too.
--  The number lives in settings (staff-only table); this function hands out only that one public value.
--  It is null until the owner sets it: no document gives the number yet (OQ-49).
create or replace function public.shop_contact() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('phone', (select nullif(value #>> '{}', '') from settings where key = 'shop_phone'));
$$;
revoke execute on function public.shop_contact() from public;
grant execute on function public.shop_contact() to anon, authenticated;
