-- 0048 (M6.5): manage saved addresses (design 25): one default per customer, edit the words, delete.
--  Delete is soft (deleted_at): past orders keep pointing at the address. An address used by an order that is not
--  delivered or cancelled cannot be deleted. Deleting the default makes the newest remaining address the default.
--  my_addresses stays newest first (M7.6) and now says which one is the default; the screen and checkout use the flag.
--  Moving the pin is not an edit: the customer adds a new address (the server must work out km and zone again).
alter table addresses add column if not exists is_default boolean not null default false;
alter table addresses add column if not exists deleted_at timestamptz;

-- Existing customers: their newest address becomes the default.
update addresses a set is_default = true
  where a.id in (select distinct on (user_id) id from addresses where deleted_at is null order by user_id, created_at desc);
create unique index if not exists addresses_one_default on addresses (user_id) where is_default and deleted_at is null;

create or replace function public.trg_address_first_default() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from addresses where user_id = new.user_id and is_default and deleted_at is null) then new.is_default := true; end if;
  return new;
end $$;
drop trigger if exists address_first_default on addresses;
create trigger address_first_default before insert on addresses for each row execute function public.trg_address_first_default();

-- No new order (any path: place_order, phone order, list) may use a deleted address.
create or replace function public.trg_order_address_live() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.address_id is not null and (tg_op = 'INSERT' or new.address_id is distinct from old.address_id)
     and exists (select 1 from addresses where id = new.address_id and deleted_at is not null) then
    raise exception 'bad_address';
  end if;
  return new;
end $$;
drop trigger if exists order_address_live on orders;
create trigger order_address_live before insert or update of address_id on orders for each row execute function public.trg_order_address_live();

create or replace function public.my_addresses() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label, 'village', a.village, 'landmark', a.landmark, 'alt_phone', a.alt_phone,
      'zone', a.zone, 'km', a.km, 'fee', z.fee, 'min_order', z.min_order, 'is_default', a.is_default) order by a.created_at desc)
    from addresses a left join zones z on z.code = a.zone where a.user_id = auth.uid() and a.deleted_at is null), '[]'::jsonb);
end $$;

create or replace function public._my_address(p_id uuid) returns addresses language plpgsql stable security definer set search_path = public as $$
declare a addresses;
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  select * into a from addresses where id = p_id and user_id = auth.uid() and deleted_at is null;
  if not found then raise exception 'no_such_address' using errcode = 'P0002'; end if;
  return a;
end $$;

create or replace function public.set_default_address(p_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare a addresses := public._my_address(p_id);
begin
  update addresses set is_default = false where user_id = a.user_id and is_default and id <> a.id;
  update addresses set is_default = true where id = a.id;
end $$;

create or replace function public.update_address(p_id uuid, p_label text, p_village text, p_landmark text, p_alt_phone text default null) returns void
language plpgsql volatile security definer set search_path = public as $$
declare a addresses := public._my_address(p_id); lm text := btrim(coalesce(p_landmark, ''));
begin
  if btrim(coalesce(p_label, '')) = '' then raise exception 'label_required'; end if;
  if length(lm) < 5 or length(lm) > 120 then raise exception 'bad_landmark'; end if;   -- same limits as the details form (M6.3)
  update addresses set label = btrim(p_label), village = btrim(coalesce(p_village, '')), landmark = lm, alt_phone = nullif(btrim(coalesce(p_alt_phone, '')), '')
    where id = a.id;
end $$;

create or replace function public.delete_address(p_id uuid) returns void
language plpgsql volatile security definer set search_path = public as $$
declare a addresses := public._my_address(p_id);
begin
  if exists (select 1 from orders o where o.address_id = a.id and o.status not in ('delivered', 'cancelled')) then raise exception 'address_in_use'; end if;
  update addresses set deleted_at = now(), is_default = false where id = a.id;
  if a.is_default then
    update addresses set is_default = true
      where id = (select id from addresses where user_id = a.user_id and deleted_at is null order by created_at desc limit 1);
  end if;
end $$;

revoke execute on function public._my_address(uuid), public.set_default_address(uuid), public.update_address(uuid, text, text, text, text), public.delete_address(uuid) from public, anon;
grant execute on function public.set_default_address(uuid), public.update_address(uuid, text, text, text, text), public.delete_address(uuid) to authenticated;
-- The direct column update grant from 0009 stays (an M6.1 test relies on it); the app edits through update_address.
