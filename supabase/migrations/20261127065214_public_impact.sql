-- Safe public totals: no organization names, pickup addresses, identifiers or photos.
create function public.fb_impact() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('servings',coalesce(sum(r.actual) filter (where d.details->>'unit'='servings'),0),'kg',coalesce(sum(r.actual) filter (where d.details->>'unit'='kg'),0),'handoffs',count(r.donation)) from public.fb_receipts r join public.fb_donations d on d.id=r.donation;
$$;
revoke all on function public.fb_impact() from public;
grant execute on function public.fb_impact() to anon, authenticated;
