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
