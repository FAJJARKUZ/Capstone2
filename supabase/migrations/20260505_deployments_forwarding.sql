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