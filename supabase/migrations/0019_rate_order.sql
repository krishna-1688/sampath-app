-- 0019 (M8.7): rating after delivery. Writes only through rate_order; one rating per order (a second call updates it).
alter table ratings add column tags text[] not null default '{}';
revoke insert on ratings from authenticated;

create or replace function public.rate_order(p_order_id bigint, p_stars int, p_tags text[] default '{}', p_comment text default null) returns void
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid(); o orders; c text := nullif(btrim(coalesce(p_comment, '')), ''); t text;
begin
  if uid is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into o from orders where id = p_order_id and user_id = uid;
  if not found then raise exception 'no_such_order' using errcode = 'P0002'; end if;
  if o.status <> 'delivered' then raise exception 'not_delivered' using detail = o.status; end if;
  if p_stars is null or p_stars not between 1 and 5 then raise exception 'bad_stars'; end if;
  if c is not null and char_length(c) > 500 then raise exception 'comment_too_long'; end if;
  foreach t in array coalesce(p_tags, '{}') loop
    if t not in ('on_time', 'well_packed', 'fresh_vegetables', 'polite_rider', 'fair_prices', 'swap_fine') then raise exception 'bad_tag' using detail = t; end if;
  end loop;
  insert into ratings (order_id, user_id, stars, tags, comment) values (p_order_id, uid, p_stars, coalesce(p_tags, '{}'), c)
    on conflict (order_id) do update set stars = excluded.stars, tags = excluded.tags, comment = excluded.comment, at = now();
end $$;
revoke execute on function public.rate_order(bigint, int, text[], text) from public, anon;
grant execute on function public.rate_order(bigint, int, text[], text) to authenticated;
