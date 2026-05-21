-- File: 20250219_add_serial_and_deployment_link.sql
-- Run this on existing databases to add serial_number and deployment link.
-- New installs already have these in schema.sql.

ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS serial_number text;

ALTER TABLE public.deployments ADD COLUMN IF NOT EXISTS inventory_item_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL;

-- File: 20260326_fix_clearance_upload_rls.sql
-- Fix Administrator clearance document uploads hitting:
-- "new row violates row-level security policy"
--
-- Run this migration on existing Supabase databases.

-- Ensure clearances policies are explicit for insert/update/delete checks
ALTER TABLE public.clearances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own clearances" ON public.clearances;
DROP POLICY IF EXISTS "Admin accounting read update clearances" ON public.clearances;
DROP POLICY IF EXISTS "Users read own clearances" ON public.clearances;
DROP POLICY IF EXISTS "Admin accounting delete clearances" ON public.clearances;

CREATE POLICY "Users can insert own clearances"
  ON public.clearances FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin accounting read clearances"
  ON public.clearances FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role IN ('ADMIN', 'ACCOUNTING')
    )
  );

CREATE POLICY "Admin accounting update clearances"
  ON public.clearances FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role IN ('ADMIN', 'ACCOUNTING')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role IN ('ADMIN', 'ACCOUNTING')
    )
  );

CREATE POLICY "Admin accounting delete clearances"
  ON public.clearances FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role IN ('ADMIN', 'ACCOUNTING')
    )
  );

CREATE POLICY "Users read own clearances"
  ON public.clearances FOR SELECT
  USING (auth.uid() = user_id);

-- Storage policies for documents bucket
-- (including Admin uploads for clearance docs)
DROP POLICY IF EXISTS "Authenticated read documents" ON storage.objects;
DROP POLICY IF EXISTS "Accounting upload deployment letters" ON storage.objects;
DROP POLICY IF EXISTS "Accounting update deployment letters" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload clearance docs" ON storage.objects;
DROP POLICY IF EXISTS "Admin update clearance docs" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete clearance docs" ON storage.objects;

CREATE POLICY "Authenticated read documents"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'documents' AND auth.role() = 'authenticated');

CREATE POLICY "Accounting upload deployment letters"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role = 'ACCOUNTING'
    )
  );

CREATE POLICY "Accounting update deployment letters"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role = 'ACCOUNTING'
    )
  );

CREATE POLICY "Admin upload clearance docs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role = 'ADMIN'
    )
  );

CREATE POLICY "Admin update clearance docs"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role = 'ADMIN'
    )
  );

CREATE POLICY "Admin delete clearance docs"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'documents'
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = auth.uid() AND role = 'ADMIN'
    )
  );

-- File: 20260326_fix_storage_role_fallback_for_clearance_upload.sql
-- Fix storage RLS upload failures like:
-- "new row violates row-level security policy"
--
-- Root cause in existing databases:
-- policies depended only on public.profiles role checks.
-- If profile row is missing/out-of-sync, upload gets blocked.
--
-- This migration allows role fallback from auth metadata JWT.

DROP POLICY IF EXISTS "Accounting upload deployment letters" ON storage.objects;
DROP POLICY IF EXISTS "Accounting update deployment letters" ON storage.objects;
DROP POLICY IF EXISTS "Admin upload clearance docs" ON storage.objects;
DROP POLICY IF EXISTS "Admin update clearance docs" ON storage.objects;

CREATE POLICY "Accounting upload deployment letters"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'documents'
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'ACCOUNTING'
      )
      OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'ACCOUNTING'
    )
  );

CREATE POLICY "Accounting update deployment letters"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'documents'
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'ACCOUNTING'
      )
      OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'ACCOUNTING'
    )
  );

CREATE POLICY "Admin upload clearance docs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'documents'
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'ADMIN'
      )
      OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'ADMIN'
    )
  );

CREATE POLICY "Admin update clearance docs"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'documents'
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND role = 'ADMIN'
      )
      OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'ADMIN'
    )
  );

-- File: 20260326_orders_shop_rls.sql
-- Orders / Shop RLS policies
-- - Admin creates stock_requests (equipment requests)
-- - Supplier reads stock_requests and updates availability
-- - Reports/Finances access handled at app route level

-- stock_requests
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
  );np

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

-- supplier_invoices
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

-- File: 20260430_add_asset_types.sql
-- Add asset_type column and new fields for different asset types
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS asset_type TEXT DEFAULT 'COMPUTER' CHECK (asset_type IN ('COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR'));

-- Add new fields for printer/scanner assets
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS "user" TEXT; -- renamed from asset_user for clarity

-- Add new fields for UPS/AVR assets
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS data_port TEXT;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS purchase_date DATE;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS account TEXT;

-- Add printer field to computer assets
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS printer TEXT;

-- Remove mac_address column as requested
ALTER TABLE public.inventory_items DROP COLUMN IF EXISTS mac_address;

-- File: 20260430_fix_inventory_items_columns.sql
-- Fix inventory_items table columns for schema cache issue
-- This migration explicitly ensures all required columns exist

BEGIN;

-- Ensure asset_type column exists
ALTER TABLE public.inventory_items
ADD COLUMN IF NOT EXISTS asset_type TEXT NOT NULL DEFAULT 'COMPUTER';

-- Add constraint if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'inventory_items'
      AND c.conname = 'inventory_items_asset_type_check'
  ) THEN
    ALTER TABLE public.inventory_items
    ADD CONSTRAINT inventory_items_asset_type_check
    CHECK (asset_type IN ('COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR'));
  END IF;
END;
$$;

-- Ensure serial_number column exists for tracking
ALTER TABLE public.inventory_items
ADD COLUMN IF NOT EXISTS serial_number TEXT;

-- Ensure all the asset-specific columns exist
ALTER TABLE public.inventory_items
ADD COLUMN IF NOT EXISTS printer TEXT,
ADD COLUMN IF NOT EXISTS brand TEXT,
ADD COLUMN IF NOT EXISTS model TEXT,
ADD COLUMN IF NOT EXISTS data_port TEXT;

COMMIT;

-- File: 20260501_add_inventory_quantity_and_request_tracking.sql
-- Add quantity to inventory_items and request tracking table

alter table public.inventory_items add column if not exists quantity int default 1;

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
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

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

-- File: 20260502_ensure_inventory_asset_type.sql
-- Ensure inventory_items has the asset_type column for older installations
ALTER TABLE public.inventory_items
  ADD COLUMN IF NOT EXISTS asset_type TEXT NOT NULL DEFAULT 'COMPUTER';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'inventory_items'
      AND c.conname = 'inventory_items_asset_type_check'
  ) THEN
    ALTER TABLE public.inventory_items
      ADD CONSTRAINT inventory_items_asset_type_check
      CHECK (asset_type IN ('COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR'));
  END IF;
END;
$$;

-- File: 20260503_add_disposed_components.sql
-- Add disposed_components column to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS disposed_components text[] DEFAULT '{}';

-- File: 20260503_add_monitor_to_inventory_items.sql
-- Add monitor column to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS monitor text;

-- File: 20260504_add_deployments_columns.sql
-- Add deployment-related columns to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS printer text;
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISPOSED'));
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS disposed_components text[] DEFAULT '{}';

-- File: 20260504_update_profile_role_constraint.sql
-- Update profile role constraint to include BOOKSTORE
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('ADMIN', 'ACCOUNTING', 'BOOKSTORE'));

-- File: 20260505_add_category_field.sql
-- Add category field to inventory_items table and remove account field
alter table public.inventory_items
add column if not exists category text;

-- Create index on category for faster filtering
create index if not exists idx_inventory_items_category on public.inventory_items(category);

-- Drop account column if it exists (no longer needed per new requirements)
alter table public.inventory_items
drop column if exists account;

-- File: 20260505_add_inventory_status.sql
-- Add status column to inventory_items table
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DISPOSED'));

-- File: 20260505_add_request_tracking_forwarding.sql
-- Add forwarded tracking fields for request_tracking.

alter table public.request_tracking add column if not exists forwarded_to text;
alter table public.request_tracking add column if not exists forwarded_at timestamptz;

comment on column public.request_tracking.forwarded_to is 'Forwarded destination, typically Accounting & Bookstore';
comment on column public.request_tracking.forwarded_at is 'Timestamp when the request was forwarded to Accounting & Bookstore';

-- File: 20260505_add_reviewed_role_forwarding.sql
-- Add reviewer role fields for forwarded approvals and declines

alter table public.deployments add column if not exists reviewed_by_role text;
comment on column public.deployments.reviewed_by_role is 'Role of the user who reviewed this forwarded deployment (ACCOUNTING or BOOKSTORE)';

alter table public.request_tracking add column if not exists reviewed_by uuid references auth.users(id);
alter table public.request_tracking add column if not exists reviewed_by_role text;
alter table public.request_tracking add column if not exists reviewed_at timestamptz;
alter table public.request_tracking add column if not exists reviewed_notes text;

comment on column public.request_tracking.reviewed_by is 'User who reviewed this forwarded request tracking entry';
comment on column public.request_tracking.reviewed_by_role is 'Role of the user who reviewed this forwarded request tracking entry (ACCOUNTING or BOOKSTORE)';
comment on column public.request_tracking.reviewed_at is 'When the forwarded request tracking entry was reviewed';
comment on column public.request_tracking.reviewed_notes is 'Optional notes from the reviewer';

-- File: 20260505_bookstore_documents_stock_requests.sql
-- Bookstore: view all clearance documents, approve/reject (with Accounting)
-- Bookstore: supplier role on stock_requests (equipment requests from Admin)

alter table public.stock_requests add column if not exists stock_availability text;
alter table public.stock_requests add column if not exists request_status text default 'pending';

comment on column public.stock_requests.stock_availability is 'Supplier view: in_stock | low_stock | out_of_stock';
comment on column public.stock_requests.request_status is 'pending | approved | declined';

-- Clearances: let Bookstore read all rows and update (approve/reject), same as Accounting
drop policy if exists "Admin accounting read clearances" on public.clearances;
create policy "Admin accounting bookstore read clearances"
  on public.clearances for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  );

drop policy if exists "Admin accounting update clearances" on public.clearances;
create policy "Admin accounting bookstore update clearances"
  on public.clearances for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  );

-- stock_requests: treat Bookstore as supplier (alongside legacy SUPPLIER role)
drop policy if exists "stock_requests_select_admin_supplier" on public.stock_requests;
drop policy if exists "stock_requests_update_admin_supplier" on public.stock_requests;

create policy "stock_requests_select_admin_bookstore_supplier"
  on public.stock_requests for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'BOOKSTORE', 'SUPPLIER')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('ADMIN', 'BOOKSTORE', 'SUPPLIER')
  );

create policy "stock_requests_update_admin_bookstore_supplier"
  on public.stock_requests for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'BOOKSTORE', 'SUPPLIER')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('ADMIN', 'BOOKSTORE', 'SUPPLIER')
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'BOOKSTORE', 'SUPPLIER')
    )
    or (auth.jwt() -> 'user_metadata' ->> 'role') in ('ADMIN', 'BOOKSTORE', 'SUPPLIER')
  );

-- File: 20260505_deployments_forwarding.sql
-- Add forwarding columns to deployments table for Admin -> Accounting/Bookstore workflow
-- Admin can forward deployment forms, Accounting/Bookstore can view and approve/decline

alter table public.deployments add column if not exists forwarded_at timestamptz;
alter table public.deployments add column if not exists forwarded_to text;
alter table public.deployments add column if not exists status text default 'draft' check (status in ('draft', 'forwarded', 'approved', 'declined'));
alter table public.deployments add column if not exists reviewed_by uuid references auth.users(id);
alter table public.deployments add column if not exists reviewed_at timestamptz;
alter table public.deployments add column if not exists review_notes text;

comment on column public.deployments.forwarded_at is 'When Admin forwarded this deployment to Accounting/Bookstore';
comment on column public.deployments.forwarded_to is 'Who this was forwarded to (Accounting & Bookstore)';
comment on column public.deployments.status is 'draft | forwarded | approved | declined';
comment on column public.deployments.reviewed_by is 'User who reviewed (Accounting/Bookstore)';
comment on column public.deployments.reviewed_at is 'When it was reviewed';
comment on column public.deployments.review_notes is 'Review notes from Accounting/Bookstore';

-- RLS: Deployments - Admin can create/forward, Accounting/Bookstore can view/update forwarded ones
drop policy if exists "deployments_select_admin_accounting_bookstore" on public.deployments;
drop policy if exists "deployments_insert_admin" on public.deployments;
drop policy if exists "deployments_update_admin_accounting_bookstore" on public.deployments;

create policy "deployments_select_admin_accounting_bookstore"
  on public.deployments for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  );

create policy "deployments_insert_admin"
  on public.deployments for insert
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'ADMIN'
    )
  );

create policy "deployments_update_admin_accounting_bookstore"
  on public.deployments for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  );

-- File: 20260506_add_disposed_component_values.sql
alter table public.inventory_items
  add column if not exists disposed_component_values jsonb default '{}';

-- File: 20260506_deployment_forms.sql
-- Deployment forms submitted by Accounting; Accounting + Bookstore approve/decline

create table if not exists public.deployment_forms (
  id uuid primary key default uuid_generate_v4(),
  submitted_by uuid references auth.users(id) on delete set null,
  document_name text,
  document_no text,
  department text,
  form_date date,
  recipient_name text,
  rows jsonb default '[]'::jsonb,
  received_by text,
  noted_by text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_notes text,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists deployment_forms_submitted_by_idx on public.deployment_forms (submitted_by);
create index if not exists deployment_forms_status_idx on public.deployment_forms (status);

alter table public.deployment_forms enable row level security;

drop policy if exists "deployment_forms_select_staff" on public.deployment_forms;
drop policy if exists "deployment_forms_insert_accounting" on public.deployment_forms;
drop policy if exists "deployment_forms_update_reviewers" on public.deployment_forms;

create policy "deployment_forms_select_staff"
  on public.deployment_forms for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('ADMIN', 'ACCOUNTING', 'BOOKSTORE')
    )
  );

create policy "deployment_forms_insert_accounting"
  on public.deployment_forms for insert
  with check (
    submitted_by = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'ACCOUNTING'
    )
  );

create policy "deployment_forms_update_reviewers"
  on public.deployment_forms for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('ACCOUNTING', 'BOOKSTORE')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('ACCOUNTING', 'BOOKSTORE')
    )
  );

-- File: 20260507_add_item_column.sql
-- Add item column to inventory_items table for item name/description
-- This column will store the item name/description for each asset

alter table public.inventory_items
add column if not exists item text;

-- Create index on item for faster searching and filtering
create index if not exists idx_inventory_items_item on public.inventory_items(item);

-- Add comment to document the column purpose
comment on column public.inventory_items.item is 'Item name or description for the asset';