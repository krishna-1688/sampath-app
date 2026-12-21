-- 0044 (M4.5): add, reorder and delete product photos. A photo is a pair of rows (thumb + detail) that share a sort number.
-- The files in R2 are not deleted in v1 (noted in DECISIONS).
create or replace function public.add_product_images(p_product uuid, p_variant uuid, p_thumb text, p_detail text) returns bigint[]
language plpgsql volatile security definer set search_path = public as $$
declare n int; a bigint; b bigint;
begin
  perform public._owner_only();
  if btrim(coalesce(p_thumb, '')) = '' or btrim(coalesce(p_detail, '')) = '' then raise exception 'bad_url'; end if;
  if not exists (select 1 from products where id = p_product) then raise exception 'no_such_product' using errcode = 'P0002'; end if;
  if p_variant is not null and not exists (select 1 from variants where id = p_variant and product_id = p_product) then raise exception 'no_such_size'; end if;
  select coalesce(max(sort), 0) + 1 into n from product_images where product_id = p_product;
  insert into product_images (product_id, variant_id, kind, url, sort) values (p_product, p_variant, 'thumb', btrim(p_thumb), n) returning id into a;
  insert into product_images (product_id, variant_id, kind, url, sort) values (p_product, p_variant, 'detail', btrim(p_detail), n) returning id into b;
  return array[a, b];
end $$;

-- p_first_ids: the id of one row of each photo (either its thumb or detail row), in the new order.
create or replace function public.reorder_product_images(p_product uuid, p_first_ids bigint[]) returns void
language plpgsql volatile security definer set search_path = public as $$
declare i int := 0; x bigint; old int;
begin
  perform public._owner_only();
  foreach x in array p_first_ids loop
    i := i + 1;
    select sort into old from product_images where id = x and product_id = p_product;
    if old is null then continue; end if;
    update product_images set sort = i * 10 where product_id = p_product and sort = old and variant_id is not distinct from (select variant_id from product_images where id = x);
  end loop;
end $$;

create or replace function public.delete_product_image(p_id bigint) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare r product_images; n int;
begin
  perform public._owner_only();
  select * into r from product_images where id = p_id;
  if not found then return 0; end if;
  delete from product_images where product_id = r.product_id and sort = r.sort and variant_id is not distinct from r.variant_id;
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.add_product_images(uuid, uuid, text, text), public.reorder_product_images(uuid, bigint[]), public.delete_product_image(bigint) from public, anon;
grant execute on function public.add_product_images(uuid, uuid, text, text), public.reorder_product_images(uuid, bigint[]), public.delete_product_image(bigint) to authenticated;
