-- Private schema (not exposed via the Data API) for helper functions
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.support_staff s
    where s.user_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_staff() from public, anon;
grant execute on function private.is_staff() to authenticated;

-- Enable RLS everywhere
alter table public.orders        enable row level security;
alter table public.tickets       enable row level security;
alter table public.kb_documents  enable row level security;
alter table public.security_log  enable row level security;
alter table public.error_log     enable row level security;
alter table public.support_staff enable row level security;

-- Table privileges: anon gets nothing (public form goes through the server API route)
revoke all on public.orders, public.tickets, public.kb_documents,
              public.security_log, public.error_log, public.support_staff
  from anon, authenticated;
revoke all on sequence public.ticket_number_seq from anon, authenticated;

grant select on public.orders, public.tickets, public.security_log,
                public.error_log, public.support_staff
  to authenticated;
-- Staff may only change workflow fields on a ticket
grant update (status, status_reason, final_reply, handled_by) on public.tickets to authenticated;

-- Policies: approved staff only
create policy "staff read orders" on public.orders
  for select to authenticated using ((select private.is_staff()));

create policy "staff read tickets" on public.tickets
  for select to authenticated using ((select private.is_staff()));

create policy "staff update tickets" on public.tickets
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "staff read security_log" on public.security_log
  for select to authenticated using ((select private.is_staff()));

create policy "staff read error_log" on public.error_log
  for select to authenticated using ((select private.is_staff()));

create policy "user reads own staff row" on public.support_staff
  for select to authenticated using (user_id = (select auth.uid()));

-- kb_documents: no policies -> only service_role (n8n) can access

-- Realtime for the live dashboard (postgres_changes respects RLS)
alter publication supabase_realtime add table public.tickets;
