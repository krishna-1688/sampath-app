-- 0030 (M10.5): stock rules.
--  * A variant turns unavailable by itself when its stock falls to low_at, and comes back when stock rises above it. Only variants the rule hid
--    (auto_off) come back by themselves; one the owner switched off, or a delayed supplier hid, is never switched on by a stock move.
--  * A variant with no stock figure (null) is never auto-hidden, and a pick no longer makes up a negative figure for it.
--  * stock_count: weekly count lines set the absolute stock. stock_in no longer re-enables an item that is still at or below low_at.
--  * stock_overview: the low-stock list, plus items flagged for counting (3 or more out-of-stock lines in 7 days and no count in 7 days).
alter table variants add column if not exists auto_off boolean not null default false;

create or replace function public.apply_stock_move() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update variants set stock = case new.kind
      when 'in'    then coalesce(stock, 0) + new.qty
      when 'pick'  then case when stock is null then null else stock - new.qty end
      else new.qty end,
    updated_at = now()
  where id = new.variant_id;
  return new;
end $$;

create or replace function public.auto_sold_out() returns trigger language plpgsql as $$
begin
  if new.stock is null or new.low_at is null then return new; end if;
  if new.stock <= new.low_at then
    if new.available then new.available := false; new.auto_off := true; end if;
  elsif new.auto_off and not new.supplier_off then
    new.available := true; new.auto_off := false;
  end if;
  return new;
end $$;
drop trigger if exists variants_auto_sold_out on variants;
create trigger variants_auto_sold_out before update of stock on variants for each row execute function public.auto_sold_out();

create or replace function public.stock_in(p_supplier_id int, p_lines jsonb) returns int
language plpgsql volatile security definer set search_path = public as $$
declare l jsonb; n int := 0;
begin
  if public.user_role() not in ('picker','billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    if coalesce((l->>'qty')::numeric, 0) <= 0 then raise exception 'bad_qty'; end if;
    insert into stock_moves (variant_id, kind, qty, supplier_id, by_user, note) values ((l->>'variant_id')::uuid, 'in', (l->>'qty')::numeric, p_supplier_id, auth.uid(), 'stock in');
    update variants set available = true, auto_off = false
      where id = (l->>'variant_id')::uuid and not supplier_off and not available and (stock is null or low_at is null or stock > low_at);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.stock_count(p_lines jsonb) returns int
language plpgsql volatile security definer set search_path = public as $$
declare l jsonb; n int := 0;
begin
  if public.user_role() not in ('picker','billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'bad_qty'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    if (l->>'counted') is null or (l->>'counted')::numeric < 0 then raise exception 'bad_qty'; end if;
    insert into stock_moves (variant_id, kind, qty, by_user, note) values ((l->>'variant_id')::uuid, 'count', (l->>'counted')::numeric, auth.uid(), 'count');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.stock_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.user_role() not in ('picker','billing','owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.flagged desc, x.low desc, x.stock nulls last, x.name_en)
    from (
      select v.id as variant_id, p.name_en, p.name_ta, v.size_label as size, p.shelf, v.stock::float8 as stock, v.low_at::float8 as low_at,
             v.available, v.auto_off, v.supplier_off,
             (v.stock is not null and v.low_at is not null and v.stock <= v.low_at) as low,
             m.n as missing_7d,
             (m.n >= 3 and not exists (select 1 from stock_moves c where c.variant_id = v.id and c.kind = 'count' and c.at > now() - interval '7 days')) as flagged
      from variants v
      join products p on p.id = v.product_id
      cross join lateral (
        select count(*)::int as n from order_items i join orders o on o.id = i.order_id
        where i.variant_id = v.id and i.line_status in ('missing', 'swapped', 'waiting_customer') and o.created_at > now() - interval '7 days') m
    ) x
    where x.low or x.flagged or x.auto_off), '[]'::jsonb);
end $$;

revoke execute on function public.stock_in(int, jsonb), public.stock_count(jsonb), public.stock_overview() from public, anon;
grant execute on function public.stock_in(int, jsonb), public.stock_count(jsonb), public.stock_overview() to authenticated;
