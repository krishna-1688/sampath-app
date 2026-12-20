-- 0014 (M7.6): checkout needs "which address do I send this to". Newest first needs a creation time.
alter table addresses add column created_at timestamptz not null default clock_timestamp();

create or replace function public.my_addresses() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'label', a.label, 'village', a.village, 'landmark', a.landmark,
      'zone', a.zone, 'km', a.km, 'fee', z.fee, 'min_order', z.min_order) order by a.created_at desc)
    from addresses a left join zones z on z.code = a.zone where a.user_id = auth.uid()), '[]'::jsonb);
end $$;
revoke execute on function public.my_addresses() from public, anon;
grant execute on function public.my_addresses() to authenticated;
