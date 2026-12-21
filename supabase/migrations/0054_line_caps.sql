-- Security audit, 22 Dec 2026 (D-027). cart_quote is open to anyone (the cart works before login) and a 1500-line
-- cart took ~2.8 s of database time. Carts are capped at 200 lines; internal search helpers are closed to app keys.

-- 1. cart_quote: the checked wrapper keeps the public name (place_order calls it by name too); the body is unchanged.
alter function public.cart_quote(jsonb, text) rename to _cart_quote_core;
revoke execute on function public._cart_quote_core(jsonb, text) from public, anon, authenticated;

create function public.cart_quote(p_items jsonb, p_zone text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 200 then
    raise exception 'too_many_lines' using errcode = '22023', detail = '200';
  end if;
  return public._cart_quote_core(p_items, p_zone);
end $$;
revoke execute on function public.cart_quote(jsonb, text) from public;
grant execute on function public.cart_quote(jsonb, text) to anon, authenticated;

-- 2. place_order and place_order_phone refuse an oversized cart before any work is done.
create or replace function public.place_order(
  p_address_id uuid, p_items jsonb, p_missing_rule text, p_pay_mode text,
  p_slot_day date default null, p_slot_part text default null, p_key text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 200 then
    raise exception 'too_many_lines' using errcode = '22023', detail = '200';
  end if;
  return public._place_order_at(p_address_id, p_items, p_missing_rule, p_pay_mode, p_slot_day, p_slot_part, p_key, now());
end $$;

create or replace function public.place_order_phone(
  p_user_id uuid, p_address_id uuid, p_items jsonb, p_missing_rule text, p_pay_mode text,
  p_slot_day date default null, p_slot_part text default null, p_key text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 200 then
    raise exception 'too_many_lines' using errcode = '22023', detail = '200';
  end if;
  return public._place_order_phone_at(p_user_id, p_address_id, p_items, p_missing_rule, p_pay_mode, p_slot_day, p_slot_part, p_key, now());
end $$;

-- 3. Helpers that only the definer functions above use: no direct calls from the app keys.
revoke execute on function public.correct_query(text), public.expand_query(text), public.query_words(text),
  public.tamil_match(text, text, text, text), public.bought_together_ids(uuid[], integer), public.item_json(products)
  from public, anon, authenticated;
