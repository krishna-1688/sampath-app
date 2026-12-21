-- 0035 (M11.1): private bucket `lists` for photos of handwritten lists.
-- Path: {user_id}/{draft_id}/{n}.jpg (the order does not exist yet when the photos are uploaded; submit_list_order checks the folder).
-- A customer reads and writes only their own folder; staff read everything; nothing for anon. Photos are small (1 MB, JPEG only).
-- Not loaded in PGlite (no storage schema there); checked against the live project by apps/mobile/scripts/check-lists-bucket.mjs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('lists', 'lists', false, 1048576, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists lists_insert_own on storage.objects;
drop policy if exists lists_select_own_or_staff on storage.objects;
drop policy if exists lists_delete_own on storage.objects;

create policy lists_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'lists' and (storage.foldername(name))[1] = auth.uid()::text);
create policy lists_select_own_or_staff on storage.objects for select to authenticated
  using (bucket_id = 'lists' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
-- a customer can remove a photo they uploaded and then abandoned (a failed send)
create policy lists_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'lists' and (storage.foldername(name))[1] = auth.uid()::text);
