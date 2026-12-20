-- 0025 (M12.5): the owner's cash screen. Per rider for one day: deliveries, open stops, UPI taken, the cash the shop should receive,
-- and the settlement if it has been recorded. settle_cash (0012) writes the settlement; this only reads.
create or replace function public.rider_cash_day(p_day date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if public.user_role() <> 'owner' then raise exception 'not_allowed' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'rider_id', r.rider_id, 'name', p.name,
      'delivered', r.delivered, 'open', r.open, 'upi', r.upi, 'expected_cash', r.cash,
      'settled', (select jsonb_build_object('received', s.received, 'expected', s.expected, 'difference', s.received - s.expected, 'note', s.note)
                  from cash_settlements s where s.rider_id = r.rider_id and s.day = p_day))
      order by p.name, r.rider_id)
    from (
      select o.rider_id,
             count(*) filter (where o.status = 'delivered')::int as delivered,
             count(*) filter (where o.status in ('billed', 'out'))::int as open,
             coalesce(sum(o.paid_upi) filter (where o.status = 'delivered'), 0) as upi,
             coalesce(sum(o.paid_cash) filter (where o.status = 'delivered'), 0) as cash
      from orders o where o.rider_id is not null and o.slot_day = p_day group by o.rider_id) r
    join profiles p on p.id = r.rider_id), '[]'::jsonb);
end $$;
revoke execute on function public.rider_cash_day(date) from public, anon, authenticated;
grant execute on function public.rider_cash_day(date) to authenticated;
