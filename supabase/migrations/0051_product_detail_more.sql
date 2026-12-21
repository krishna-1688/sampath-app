-- 0051 (M14.7f, design 12): the product page shows "About this item" and a strip of pack photos.
--  product_detail now adds the product's description and its detail photos (in their sort order) to the item.
--  Same rule as before: only products sold for delivery.
create or replace function public.product_detail(p_product uuid) returns jsonb language sql stable security definer
set search_path = public as $$
  select public.item_json(p) || jsonb_build_object(
    'description', p.description,
    'images', coalesce((select jsonb_agg(i.url order by i.sort, i.id) from product_images i
                        where i.product_id = p.id and i.kind = 'detail'), '[]'::jsonb))
  from products p where p.id = p_product and p.in_delivery
$$;
