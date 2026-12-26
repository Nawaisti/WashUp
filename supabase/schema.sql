-- ============================================================================
-- WashUp - Skema Database PostgreSQL & Row Level Security (Supabase - Modul 4)
-- Jalankan skrip ini pada SQL Editor di Dashboard Supabase Anda.
-- ============================================================================

-- 1. Tabel utama pesanan laundry pelanggan
create table if not exists public.laundry_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_code text not null,
  customer_name text not null,
  service text not null,
  date text not null,
  amount numeric not null check (amount > 0),
  unit text not null default 'kg',
  price numeric not null check (price >= 0),
  status text not null default 'Diproses'
    check (status in ('Diproses', 'Sedang Dicuci', 'Disetrika', 'Selesai', 'Dibatalkan')),
  notes text,
  progress_step integer not null default 1 check (progress_step between 1 and 4),
  address text,
  payment_method text default 'WashPay',
  pickup_latitude double precision,
  pickup_longitude double precision,
  photo_uri text,
  created_at timestamptz not null default now()
);

-- Migrasi aman untuk tabel lama yang belum memiliki kolom Modul 5 (GPS & Foto)
alter table public.laundry_orders add column if not exists pickup_latitude double precision;
alter table public.laundry_orders add column if not exists pickup_longitude double precision;
alter table public.laundry_orders add column if not exists photo_uri text;

-- 2. Indeks untuk mempercepat query pesanan per user (diurutkan terbaru)
create index if not exists idx_laundry_orders_user_created
  on public.laundry_orders (user_id, created_at desc);

-- 3. Aktifkan Row Level Security (RLS) agar data antar-pengguna terisolasi total
alter table public.laundry_orders enable row level security;

-- 4. Kebijakan RLS berbasis auth.uid() = user_id (SELECT, INSERT, UPDATE, DELETE)
drop policy if exists "Users can view their own laundry orders" on public.laundry_orders;
create policy "Users can view their own laundry orders"
  on public.laundry_orders
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own laundry orders" on public.laundry_orders;
create policy "Users can insert their own laundry orders"
  on public.laundry_orders
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own laundry orders" on public.laundry_orders;
create policy "Users can update their own laundry orders"
  on public.laundry_orders
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own laundry orders" on public.laundry_orders;
create policy "Users can delete their own laundry orders"
  on public.laundry_orders
  for delete
  using (auth.uid() = user_id);
