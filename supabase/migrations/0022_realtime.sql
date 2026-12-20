-- 0022: live status changes. Realtime only sends rows the user may read (RLS on orders and order_items still applies).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.orders; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.order_items; exception when duplicate_object then null; end;
  end if;
end $$;
