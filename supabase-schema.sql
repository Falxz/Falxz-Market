-- N9VISORA POS schema baseline (Supabase PostgreSQL)
-- Run in Supabase SQL Editor. This schema alone does not wire the frontend cloud sync.
create extension if not exists pgcrypto;

create table if not exists public.pos_stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  store_name text not null default 'N9VISORA Store',
  store_info text not null default '',
  whatsapp_phone text not null default '',
  low_stock_limit integer not null default 5 check (low_stock_limit >= 1),
  qris_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pos_products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.pos_stores(id) on delete cascade,
  name text not null,
  sku text,
  category text not null default 'Umum',
  price numeric(14,2) not null default 0 check (price >= 0),
  cost numeric(14,2) not null default 0 check (cost >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id, sku)
);

create table if not exists public.pos_sales (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.pos_stores(id) on delete cascade,
  receipt_number text not null,
  payment_method text not null check (payment_method in ('Tunai','QRIS')),
  subtotal numeric(14,2) not null check (subtotal >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  total numeric(14,2) not null check (total >= 0),
  amount_paid numeric(14,2) not null check (amount_paid >= 0),
  change_amount numeric(14,2) not null default 0 check (change_amount >= 0),
  sold_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  unique(store_id, receipt_number)
);

create table if not exists public.pos_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.pos_sales(id) on delete cascade,
  product_id uuid references public.pos_products(id) on delete set null,
  product_name_snapshot text not null,
  sku_snapshot text,
  unit_price numeric(14,2) not null check (unit_price >= 0),
  unit_cost_snapshot numeric(14,2) not null default 0 check (unit_cost_snapshot >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(14,2) not null check (line_total >= 0)
);

create table if not exists public.pos_stock_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.pos_stores(id) on delete cascade,
  product_id uuid references public.pos_products(id) on delete set null,
  product_name_snapshot text not null,
  movement_type text not null check (movement_type in ('in','out','adjust','sale')),
  quantity_delta integer not null,
  stock_before integer not null check (stock_before >= 0),
  stock_after integer not null check (stock_after >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create index if not exists pos_products_store_active_idx on public.pos_products(store_id, active);
create index if not exists pos_sales_store_sold_at_idx on public.pos_sales(store_id, sold_at desc);
create index if not exists pos_sale_items_sale_idx on public.pos_sale_items(sale_id);
create index if not exists pos_stock_movements_store_created_idx on public.pos_stock_movements(store_id, created_at desc);

alter table public.pos_stores enable row level security;
alter table public.pos_products enable row level security;
alter table public.pos_sales enable row level security;
alter table public.pos_sale_items enable row level security;
alter table public.pos_stock_movements enable row level security;

-- Owner-only policies. The frontend must authenticate a user and select their store.
drop policy if exists "store owner reads own store" on public.pos_stores;
create policy "store owner reads own store" on public.pos_stores for select to authenticated using (owner_id = auth.uid());
drop policy if exists "store owner creates own store" on public.pos_stores;
create policy "store owner creates own store" on public.pos_stores for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "store owner updates own store" on public.pos_stores;
create policy "store owner updates own store" on public.pos_stores for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Store child rows are accessible only when the authenticated user owns the parent store.
create or replace function public.n9visora_owns_store(target_store uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.pos_stores s where s.id = target_store and s.owner_id = auth.uid()) $$;
revoke all on function public.n9visora_owns_store(uuid) from public;
grant execute on function public.n9visora_owns_store(uuid) to authenticated;

drop policy if exists "owner manages products" on public.pos_products;
create policy "owner manages products" on public.pos_products for all to authenticated using (public.n9visora_owns_store(store_id)) with check (public.n9visora_owns_store(store_id));
drop policy if exists "owner manages sales" on public.pos_sales;
create policy "owner manages sales" on public.pos_sales for all to authenticated using (public.n9visora_owns_store(store_id)) with check (public.n9visora_owns_store(store_id));
drop policy if exists "owner manages sale items" on public.pos_sale_items;
create policy "owner manages sale items" on public.pos_sale_items for all to authenticated using (exists(select 1 from public.pos_sales s where s.id = sale_id and public.n9visora_owns_store(s.store_id))) with check (exists(select 1 from public.pos_sales s where s.id = sale_id and public.n9visora_owns_store(s.store_id)));
drop policy if exists "owner manages stock movements" on public.pos_stock_movements;
create policy "owner manages stock movements" on public.pos_stock_movements for all to authenticated using (public.n9visora_owns_store(store_id)) with check (public.n9visora_owns_store(store_id));
