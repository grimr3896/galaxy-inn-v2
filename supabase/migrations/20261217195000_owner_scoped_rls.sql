-- GALAXY owner isolation hardening
-- Applied to the GALAXY Supabase project. Re-run only through migration history.
create or replace function private.is_business_owner(target_business uuid, target_owner text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists (
   select 1 from public.profiles p
   where p.id=(select auth.uid()) and p.business_id=target_business and p.is_active
     and p.role_code in ('ADMIN_1','ADMIN_2') and p.owner_scope=target_owner
 )
$$;

alter table public.businesses enable row level security;
alter table public.roles enable row level security;

drop policy if exists "business members read businesses" on public.businesses;
drop policy if exists "businesses member read" on public.businesses;
create policy "business members read own business" on public.businesses
 for select to authenticated using(private.is_business_member(id));

drop policy if exists "roles readable" on public.roles;
create policy "roles read authenticated" on public.roles
 for select to authenticated using(true);

do $$
declare t text;
begin
 foreach t in array array['products','inventories','stock_batches','bottles','stock_movements','expenses','product_pour_variants']
 loop
   execute format('drop policy if exists %I on public.%I', 'admins manage '||t, t);
   execute format(
     'create policy %I on public.%I for all to authenticated using (private.is_business_owner(business_id, owner_code) or (owner_code = ''SHARED'' and private.is_business_admin(business_id))) with check (private.is_business_owner(business_id, owner_code) or (owner_code = ''SHARED'' and private.is_business_admin(business_id)))',
     'owner scope manage '||t, t
   );
 end loop;
end $$;
