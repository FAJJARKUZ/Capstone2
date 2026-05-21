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
