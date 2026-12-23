-- N9VISORA security hardening migration (PostgreSQL / Supabase)
-- Run after supabase-schema.sql in Supabase SQL Editor.
-- Owner is implicit via pos_stores.owner_id; invited staff are rows in pos_store_members.

create table if not exists public.pos_store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.pos_stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','cashier')),
  created_at timestamptz not null default now(),
  unique(store_id,user_id)
);
create index if not exists pos_store_members_user_store_idx on public.pos_store_members(user_id,store_id);
alter table public.pos_store_members enable row level security;

create or replace function public.n9visora_has_role(target_store uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path=public,pg_temp
as $$
  select exists(select 1 from public.pos_stores s where s.id=target_store and s.owner_id=auth.uid())
  or exists(select 1 from public.pos_store_members m where m.store_id=target_store and m.user_id=auth.uid() and m.role=any(allowed_roles));
$$;
revoke all on function public.n9visora_has_role(uuid,text[]) from public, anon;
grant execute on function public.n9visora_has_role(uuid,text[]) to authenticated;

-- Members can see their own membership. Owners may manage staff memberships.
drop policy if exists "member reads own membership" on public.pos_store_members;
create policy "member reads own membership" on public.pos_store_members for select to authenticated
using (user_id=auth.uid() or public.n9visora_owns_store(store_id));
drop policy if exists "owner manages memberships" on public.pos_store_members;
create policy "owner manages memberships" on public.pos_store_members for all to authenticated
using (public.n9visora_owns_store(store_id))
with check (public.n9visora_owns_store(store_id) and role in ('admin','cashier'));

-- Replace earlier owner-only / broad policies with role-aware policies.
drop policy if exists "store owner reads own store" on public.pos_stores;
drop policy if exists "store owner creates own store" on public.pos_stores;
drop policy if exists "store owner updates own store" on public.pos_stores;
drop policy if exists "store member reads store" on public.pos_stores;
drop policy if exists "owner inserts store" on public.pos_stores;
drop policy if exists "owner updates store" on public.pos_stores;
create policy "store member reads store" on public.pos_stores for select to authenticated
using (owner_id=auth.uid() or exists(select 1 from public.pos_store_members m where m.store_id=id and m.user_id=auth.uid()));
create policy "owner inserts store" on public.pos_stores for insert to authenticated with check (owner_id=auth.uid());
create policy "owner updates store" on public.pos_stores for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());

-- Product read access for all store staff; write access only Owner/Admin.
drop policy if exists "owner manages products" on public.pos_products;
drop policy if exists "store staff reads products" on public.pos_products;
drop policy if exists "owner admin manage products" on public.pos_products;
create policy "store staff reads products" on public.pos_products for select to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin','cashier']));
create policy "owner admin manage products" on public.pos_products for all to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin']))
with check (public.n9visora_has_role(store_id,array['owner','admin']));

-- Sales: all staff can read; Owner/Admin/Cashier may insert; only Owner/Admin can modify/delete.
drop policy if exists "owner manages sales" on public.pos_sales;
drop policy if exists "store staff reads sales" on public.pos_sales;
drop policy if exists "staff creates sales" on public.pos_sales;
drop policy if exists "owner admin updates sales" on public.pos_sales;
create policy "store staff reads sales" on public.pos_sales for select to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin','cashier']));
create policy "staff creates sales" on public.pos_sales for insert to authenticated
with check (public.n9visora_has_role(store_id,array['owner','admin','cashier']) and (created_by is null or created_by=auth.uid()));
create policy "owner admin updates sales" on public.pos_sales for update to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin'])) with check (public.n9visora_has_role(store_id,array['owner','admin']));
create policy "owner admin deletes sales" on public.pos_sales for delete to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin']));

-- Sale items are authorized through the parent sale's store.
drop policy if exists "owner manages sale items" on public.pos_sale_items;
drop policy if exists "staff reads sale items" on public.pos_sale_items;
drop policy if exists "staff inserts sale items" on public.pos_sale_items;
drop policy if exists "owner admin changes sale items" on public.pos_sale_items;
create policy "staff reads sale items" on public.pos_sale_items for select to authenticated
using (exists(select 1 from public.pos_sales s where s.id=sale_id and public.n9visora_has_role(s.store_id,array['owner','admin','cashier'])));
create policy "staff inserts sale items" on public.pos_sale_items for insert to authenticated
with check (exists(select 1 from public.pos_sales s where s.id=sale_id and public.n9visora_has_role(s.store_id,array['owner','admin','cashier'])));
create policy "owner admin changes sale items" on public.pos_sale_items for all to authenticated
using (exists(select 1 from public.pos_sales s where s.id=sale_id and public.n9visora_has_role(s.store_id,array['owner','admin'])))
with check (exists(select 1 from public.pos_sales s where s.id=sale_id and public.n9visora_has_role(s.store_id,array['owner','admin'])));

-- Staff can read movement history; only Owner/Admin can record stock adjustments.
drop policy if exists "owner manages stock movements" on public.pos_stock_movements;
drop policy if exists "staff reads stock movements" on public.pos_stock_movements;
drop policy if exists "owner admin records stock movements" on public.pos_stock_movements;
create policy "staff reads stock movements" on public.pos_stock_movements for select to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin','cashier']));
create policy "owner admin records stock movements" on public.pos_stock_movements for insert to authenticated
with check (public.n9visora_has_role(store_id,array['owner','admin']) and (created_by is null or created_by=auth.uid()));
create policy "owner admin changes stock movements" on public.pos_stock_movements for update to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin'])) with check (public.n9visora_has_role(store_id,array['owner','admin']));
create policy "owner admin deletes stock movements" on public.pos_stock_movements for delete to authenticated
using (public.n9visora_has_role(store_id,array['owner','admin']));

-- Keep public and anonymous privileges out of these business tables.
revoke all on public.pos_stores,public.pos_products,public.pos_sales,public.pos_sale_items,public.pos_stock_movements,public.pos_store_members from anon;
grant select,insert,update,delete on public.pos_stores,public.pos_products,public.pos_sales,public.pos_sale_items,public.pos_stock_movements,public.pos_store_members to authenticated;
