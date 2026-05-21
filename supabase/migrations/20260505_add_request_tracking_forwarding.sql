-- Add forwarded tracking fields for request_tracking.

alter table public.request_tracking add column if not exists forwarded_to text;
alter table public.request_tracking add column if not exists forwarded_at timestamptz;

comment on column public.request_tracking.forwarded_to is 'Forwarded destination, typically Accounting & Bookstore';
comment on column public.request_tracking.forwarded_at is 'Timestamp when the request was forwarded to Accounting & Bookstore';
