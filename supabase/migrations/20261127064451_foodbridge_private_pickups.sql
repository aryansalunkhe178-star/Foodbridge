create table public.fb_profiles(id uuid primary key references auth.users, name text not null, role text not null check(role in ('donor','ngo','admin')), active boolean not null default true);
create table public.fb_organizations(id uuid primary key references public.fb_profiles, name text not null);
create table public.fb_verification(id uuid primary key references public.fb_organizations, decision text not null default 'Pending', reviewer uuid references public.fb_profiles, reviewed_at timestamptz);
create table public.fb_donations(id uuid primary key default gen_random_uuid(), donor uuid not null references public.fb_profiles, collector uuid references public.fb_organizations, status text not null default 'Available', details jsonb not null, created_at timestamptz default now());
create table public.fb_receipts(donation uuid primary key references public.fb_donations, actual numeric not null check(actual>0), collected timestamptz not null default now(), distributed timestamptz);
create table public.fb_reports(id uuid primary key default gen_random_uuid(), donation uuid references public.fb_donations not null, reporter uuid references public.fb_profiles not null, reason text not null, reviewer uuid references public.fb_profiles, reviewed_at timestamptz);
create table public.fb_audit(id bigint generated always as identity primary key, actor uuid, subject uuid, action text, occurred_at timestamptz default now());
create function public.fb_signup() returns trigger language plpgsql security definer set search_path='' as $$
declare r text:=case when new.raw_user_meta_data->>'role'='ngo' then 'ngo' else 'donor' end; n text:=coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'FoodBridge member');
begin
insert into public.fb_profiles values(new.id,left(n,120),r,true);
if r='ngo' then insert into public.fb_organizations values(new.id,left(n,120)); insert into public.fb_verification(id) values(new.id); end if; return new;
end $$;
create trigger fb_new_user after insert on auth.users for each row execute function public.fb_signup();
do $$ declare t text; begin foreach t in array array['fb_profiles','fb_organizations','fb_verification','fb_donations','fb_receipts','fb_reports','fb_audit'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from anon, authenticated',t);
end loop; end $$;
-- Bounded public directory contains display names only. Safety reports are restricted.
create function public.fb_visible(owner_id uuid, collector_id uuid, state text) returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.fb_profiles p left join public.fb_verification v on v.id=p.id where p.id=auth.uid() and p.active and (p.role='admin' or owner_id=p.id or collector_id=p.id or (v.decision='Approved' and state='Available')))
$$;
revoke all on function public.fb_visible(uuid,uuid,text) from public,anon;
grant execute on function public.fb_visible(uuid,uuid,text) to authenticated;
create function public.fb_snapshot() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('users',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'role',p.role,'active',p.active,'approved',coalesce(v.decision='Approved',false),'decision',v.decision)) from public.fb_profiles p left join public.fb_verification v using(id) where p.id=auth.uid() or exists(select 1 from public.fb_profiles a where a.id=auth.uid() and a.active and a.role='admin') or exists(select 1 from public.fb_donations d where p.id in (d.donor,d.collector) and public.fb_visible(d.donor,d.collector,d.status))),'[]'::jsonb),
'donations',coalesce((select jsonb_agg((case when auth.uid() is null then d.details - array['notes','storage','allergens','meeting'] else d.details end)||jsonb_build_object('id',d.id,'donor',d.donor,'collector',d.collector,'status',case when d.status in ('Available','Accepted') and (d.details->>'end')::numeric<=extract(epoch from now())*1000 then 'Expired' else d.status end,'actual',r.actual,'collected',extract(epoch from r.collected)*1000,'distributed',extract(epoch from r.distributed)*1000) order by d.created_at desc) from public.fb_donations d left join public.fb_receipts r on r.donation=d.id where public.fb_visible(d.donor,d.collector,d.status)),'[]'::jsonb),
'reports',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('resolved',r.reviewed_at is not null)) from public.fb_reports r where r.reporter=auth.uid() or exists(select 1 from public.fb_profiles where id=auth.uid() and active and role='admin')),'[]'::jsonb))
$$;
create function public.fb_action(op text, target uuid default null, payload jsonb default '{}') returns uuid language plpgsql security definer set search_path='' as $$
declare u public.fb_profiles; d public.fb_donations; ms numeric:=extract(epoch from clock_timestamp())*1000; result uuid:=target; k text;
begin
select * into u from public.fb_profiles where id=auth.uid() and active;
if u.id is null then raise exception 'Sign in with an active account'; end if;
if op in ('publish','edit') then
 if u.role<>'donor' then raise exception 'Donor account required'; end if;
 foreach k in array array['name','address','meeting','storage','allergens','qty','unit','prepared','start','end','deadline','category','diet'] loop if coalesce(trim(payload->>k),'')='' then raise exception 'Complete required fields'; end if; end loop;
 if (payload->>'qty')::numeric<=0 or payload->>'unit' not in ('kg','servings') or not ((payload->>'prepared')::numeric<=(payload->>'start')::numeric and (payload->>'start')::numeric<(payload->>'end')::numeric and (payload->>'end')::numeric<=(payload->>'deadline')::numeric and (payload->>'end')::numeric>ms) then raise exception 'Check quantity and pickup times'; end if;
 if op='publish' then insert into public.fb_donations(donor,details) values(u.id,payload) returning id into result; return result; end if;
end if;
if op in ('verify','reject','revoke','toggle','resolve') then
 if u.role<>'admin' then raise exception 'Administrator required'; end if;
 if op='resolve' then update public.fb_reports set reviewer=u.id,reviewed_at=now() where id=target;
 elsif op='toggle' then update public.fb_profiles set active=not active where id=target and role<>'admin';
 else update public.fb_verification set decision=case op when 'verify' then 'Approved' when 'reject' then 'Rejected' else 'Pending' end, reviewer=u.id,reviewed_at=now() where id=target; end if;
 if not found then raise exception 'Record unavailable'; end if;
else
 select * into d from public.fb_donations where id=target for update;
 if d.id is null then raise exception 'Listing unavailable'; end if;
 if op='report' and length(trim(payload->>'reason'))>0 then insert into public.fb_reports(donation,reporter,reason) values(target,u.id,left(payload->>'reason',2000));
 elsif op='claim' and d.status='Available' and (d.details->>'end')::numeric>ms and exists(select 1 from public.fb_verification where id=u.id and decision='Approved') then update public.fb_donations set status='Accepted',collector=u.id where id=target;
 elsif op='release' and d.status='Accepted' and d.collector=u.id then update public.fb_donations set collector=null,status=case when (d.details->>'end')::numeric>ms then 'Available' else 'Expired' end where id=target;
 elsif op='edit' and d.donor=u.id and d.status='Available' and (d.details->>'end')::numeric>ms then update public.fb_donations set details=payload where id=target;
 elsif op='cancel' and (d.donor=u.id or u.role='admin') and d.status in ('Available','Accepted') then update public.fb_donations set status='Cancelled' where id=target;
 elsif op='collect' and d.collector=u.id and d.status in ('Collected','Distributed') then return target;
 elsif op='collect' and d.collector=u.id and d.status='Accepted' and ms between (d.details->>'start')::numeric and (d.details->>'end')::numeric and (payload->>'actual')::numeric>0 then insert into public.fb_receipts(donation,actual) values(target,(payload->>'actual')::numeric); update public.fb_donations set status='Collected' where id=target;
 elsif op='distribute' and d.collector=u.id and d.status='Collected' then update public.fb_receipts set distributed=now() where donation=target; update public.fb_donations set status='Distributed' where id=target;
 else raise exception 'Action unavailable. Check role, deadline and current status.'; end if;
end if;
insert into public.fb_audit(actor,subject,action) values(u.id,target,op); return result;
end $$;
revoke all on function public.fb_signup(), public.fb_action(text,uuid,jsonb), public.fb_snapshot() from public,anon,authenticated;
grant execute on function public.fb_action(text,uuid,jsonb) to authenticated;
grant execute on function public.fb_snapshot() to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('food-photos','food-photos',false,1048576,array['image/png','image/jpeg','image/webp']);
create policy fb_upload on storage.objects for insert to authenticated with check (bucket_id='food-photos' and (storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.fb_profiles where id=auth.uid() and active and role='donor'));
grant select on public.fb_profiles to authenticated;
create policy fb_own_profile on public.fb_profiles for select to authenticated using(id=auth.uid());

create function public.fb_photo_visible(object_path text) returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.fb_donations d where d.details->>'photo'=object_path and public.fb_visible(d.donor,d.collector,d.status))
$$;
revoke all on function public.fb_photo_visible(text) from public,anon;
grant execute on function public.fb_photo_visible(text) to authenticated;
create policy fb_read_photo on storage.objects for select to authenticated using(bucket_id='food-photos' and ((storage.foldername(name))[1]=auth.uid()::text or public.fb_photo_visible(name)));
