-- 0046 (M5.4b): "Notify me" for a sold-out size. One row per customer per size; true = newly stored, false = already there.
create or replace function public.request_stock_alert(p_variant uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from variants where id = p_variant) then raise exception 'no_such_size'; end if;
  insert into stock_alerts (user_id, variant_id) values (auth.uid(), p_variant) on conflict do nothing;
  get diagnostics n = row_count;
  return n = 1;
end $$;
revoke execute on function public.request_stock_alert(uuid) from public, anon;
grant execute on function public.request_stock_alert(uuid) to authenticated;
