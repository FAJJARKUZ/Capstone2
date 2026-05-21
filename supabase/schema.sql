-- Olivarez College Inventory Management - Supabase schema and RLS
-- Run this in the Supabase SQL Editor after creating your project.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles (extends auth.users with role)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('ADMIN', 'ACCOUNTING', 'SUPPLIER')),
  full_name text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'ADMIN'),
    new.raw_user_meta_data->>'full_name'
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Inventory items (Asset Tracking)
drop table if exists public.inventory_items cascade;
create table public.inventory_items (
  id uuid primary key default uuid_generate_v4(),
  department text not null,
  asset_type text not null default 'COMPUTER' check (asset_type in ('COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR')),
  quantity int not null default 1,
  asset_user text,
  category text,
  monitor text,
  mouse text,
  keyboard text,
  mac_address text,
  processor text,
  motherboard text,
  ram text,
  hard_drive text,
  graphic_card text,
  operating_system text,
  os_licenses text,
  color_of_case text,
  power_supply text,
  location text,
  dop text,
  remarks text,
  brand text,
  model text,
  "user" text,
  data_port text,
  purchase_date date,
  serial_number text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISPOSED')),
  disposed_components text[] default '{}',
  disposed_component_values jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Inventory movements (tracking)
create table if not exists public.inventory_movements (
  id uuid primary key default uuid_generate_v4(),
  item_id uuid references public.inventory_items(id) on delete set null,
  movement_type text,
  quantity int,
  notes text,
  created_at timestamptz default now()
);

-- Deployments (asset deployment, serial numbers)
create table if not exists public.deployments (
  id uuid primary key default uuid_generate_v4(),
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  serial_number text,
  asset_name text,
  department text,
  letter_url text,
  notes text,
  forwarded_at timestamptz,
  forwarded_to text,
  status text default 'draft' check (status in ('draft', 'forwarded', 'approved', 'declined')),
  reviewed_by uuid references auth.users(id),
  reviewed_by_role text,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz default now()
);

-- Request tracking
create table if not exists public.request_tracking (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  department text not null,
  date_requested date not null,
  item_requested text not null,
  quantity int not null default 1,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  purchasing_status text not null default 'PCXPRESS' check (purchasing_status in ('PCXPRESS', 'APPROVED', 'DECLINED')),
  received_status text not null default 'PENDING' check (received_status in ('PENDING', 'DONE', 'DECLINED')),
  deployed_status text not null default 'PENDING' check (deployed_status in ('PENDING', 'DONE')),
  forwarded_to text,
  forwarded_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewed_by_role text,
  reviewed_at timestamptz,
  reviewed_notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- request tracking RLS
alter table public.request_tracking enable row level security;

drop policy if exists "Authenticated select request tracking" on public.request_tracking;
drop policy if exists "Authenticated insert request tracking" on public.request_tracking;
drop policy if exists "Authenticated update request tracking" on public.request_tracking;
drop policy if exists "Authenticated delete request tracking" on public.request_tracking;

create policy "Authenticated select request tracking"
  on public.request_tracking for select
  using (auth.uid() is not null);

create policy "Authenticated insert request tracking"
  on public.request_tracking for insert
  with check (auth.uid() is not null);

create policy "Authenticated update request tracking"
  on public.request_tracking for update
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

create policy "Authenticated delete request tracking"
  on public.request_tracking for delete
  using (auth.uid() is not null);

-- Clearances
create table if not exists public.clearances (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete set null,
  request_type text,
  description text,
  document_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  reviewed_notes text,
  created_at timestamptz default now()
);

-- ensure existing installations get the new column
alter table public.clearances add column if not exists document_url text;

-- Stock requests (for supplier)
create table if not exists public.stock_requests (
  id uuid primary key default uuid_generate_v4(),
  item_name text,
  quantity int,
  availability text,
  stock_availability text,
  request_status text default 'pending',
  created_at timestamptz default now()
);

alter table public.stock_requests add column if not exists stock_availability text;
alter table public.stock_requests add column if not exists request_status text default 'pending';

-- Supplier invoices (optional)
create table if not exists public.supplier_invoices (
  id uuid primary key default uuid_generate_v4(),
  reference text,
  amount numeric,
  payment_status text,
  created_at timestamptz default now()
);

-- Storage bucket for deployment letters
insert into storage.buckets (id, name, public)
values ('documents', 'documents', true)
on conflict (id) do nothing;

-- RLS: profiles (users can read own profile)
alter table public.profiles enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- RLS: inventory_items (ADMIN full access)
alter table public.inventory_items enable row level security;

drop policy if exists "Admin full access inventory" on public.inventory_items;
drop policy if exists "Others read inventory" on public.inventory_items;

create policy "Admin full access inventory"
  on public.inventory_items for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN')
  )
  with check (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN')
  );

-- Allow others to read for reports
create policy "Others read inventory"
  on public.inventory_items for select
  using (
    exists (select 1 from public.profiles where id = auth.uid())
  );

-- RLS: inventory_movements
alter table public.inventory_movements enable row level security;

drop policy if exists "Admin full access movements" on public.inventory_movements;
drop policy if exists "Others read movements" on public.inventory_movements;

create policy "Admin full access movements"
  on public.inventory_movements for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN')
  );

create policy "Others read movements"
  on public.inventory_movements for select
  using (exists (select 1 from public.profiles where id = auth.uid()));

-- RLS: deployments (ADMIN + ACCOUNTING)
alter table public.deployments enable row level security;

drop policy if exists "Admin accounting deployments" on public.deployments;

create policy "Admin accounting deployments"
  on public.deployments for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING'))
  )
  with check (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING'))
  );

-- RLS: clearances
alter table public.clearances enable row level security;

drop policy if exists "Users can insert own clearances" on public.clearances;
drop policy if exists "Admin accounting read update clearances" on public.clearances;
drop policy if exists "Users read own clearances" on public.clearances;

create policy "Users can insert own clearances"
  on public.clearances for insert
  with check (auth.uid() = user_id);

create policy "Admin accounting read update clearances"
  on public.clearances for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING'))
  );

create policy "Users read own clearances"
  on public.clearances for select
  using (auth.uid() = user_id);

-- RLS: stock_requests
alter table public.stock_requests enable row level security;

drop policy if exists "Admin supplier stocks" on public.stock_requests;

drop policy if exists "stock_requests_select_admin_supplier" on public.stock_requests;
drop policy if exists "stock_requests_insert_admin" on public.stock_requests;
drop policy if exists "stock_requests_update_admin_supplier" on public.stock_requests;
drop policy if exists "stock_requests_delete_admin" on public.stock_requests;

create policy "stock_requests_select_admin_supplier"
  on public.stock_requests for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'SUPPLIER')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('ADMIN', 'SUPPLIER')
  );

create policy "stock_requests_insert_admin"
  on public.stock_requests for insert
  with check (
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'ADMIN'
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'ADMIN'
    )
  );

create policy "stock_requests_update_admin_supplier"
  on public.stock_requests for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'SUPPLIER')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('ADMIN', 'SUPPLIER')
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'SUPPLIER')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('ADMIN', 'SUPPLIER')
  );

create policy "stock_requests_delete_admin"
  on public.stock_requests for delete
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'ADMIN'
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') = 'ADMIN'
  );

-- RLS: supplier_invoices
alter table public.supplier_invoices enable row level security;

drop policy if exists "Supplier invoices" on public.supplier_invoices;

drop policy if exists "supplier_invoices_select" on public.supplier_invoices;
drop policy if exists "supplier_invoices_insert_supplier" on public.supplier_invoices;
drop policy if exists "supplier_invoices_update_supplier" on public.supplier_invoices;
drop policy if exists "supplier_invoices_delete_supplier" on public.supplier_invoices;

create policy "supplier_invoices_select"
  on public.supplier_invoices for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('SUPPLIER', 'ADMIN', 'ACCOUNTING')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('SUPPLIER', 'ADMIN', 'ACCOUNTING')
  );

create policy "supplier_invoices_insert_supplier"
  on public.supplier_invoices for insert
  with check (
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPPLIER'
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'SUPPLIER'
    )
  );

create policy "supplier_invoices_update_supplier"
  on public.supplier_invoices for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'SUPPLIER'
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPPLIER'
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'SUPPLIER'
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPPLIER'
  );

create policy "supplier_invoices_delete_supplier"
  on public.supplier_invoices for delete
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'SUPPLIER'
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') = 'SUPPLIER'
  );

-- Storage policy for documents bucket
drop policy if exists "Authenticated read documents" on storage.objects;
drop policy if exists "Accounting upload deployment letters" on storage.objects;
drop policy if exists "Accounting update deployment letters" on storage.objects;

create policy "Authenticated read documents"
  on storage.objects for select
  using (bucket_id = 'documents' and auth.role() = 'authenticated');

create policy "Accounting upload deployment letters"
  on storage.objects for insert
  with check (
    bucket_id = 'documents' and
    (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'ACCOUNTING')
      or (auth.jwt() -> 'user_metadata' ->> 'role') = 'ACCOUNTING'
    )
  );

create policy "Accounting update deployment letters"
  on storage.objects for update
  using (
    bucket_id = 'documents' and
    (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'ACCOUNTING')
      or (auth.jwt() -> 'user_metadata' ->> 'role') = 'ACCOUNTING'
    )
  );

-- allow administrators to upload clearance documents
create policy "Admin upload clearance docs"
  on storage.objects for insert
  with check (
    bucket_id = 'documents' and
    (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN')
      or (auth.jwt() -> 'user_metadata' ->> 'role') = 'ADMIN'
    )
  );

create policy "Admin update clearance docs"
  on storage.objects for update
  using (
    bucket_id = 'documents' and
    (
      exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN')
      or (auth.jwt() -> 'user_metadata' ->> 'role') = 'ADMIN'
    )
  );
