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
