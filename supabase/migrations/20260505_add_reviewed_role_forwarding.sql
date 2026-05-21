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
