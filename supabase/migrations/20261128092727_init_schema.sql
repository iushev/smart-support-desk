-- Extensions
create extension if not exists vector with schema extensions;

-- Enums
create type public.ticket_status as enum (
  'New', 'Auto-answered', 'Waiting for approval', 'Approved & sent',
  'Rejected', 'Manual review', 'Closed'
);
create type public.ticket_urgency as enum ('Low', 'Medium', 'High');
create type public.ticket_department as enum (
  'Technical support', 'Returns & refunds', 'Shipping & delivery',
  'Billing & invoices', 'Other'
);
create type public.delivery_status as enum ('Delivered', 'In transit', 'Not shipped');
create type public.staff_role as enum ('agent', 'manager');

-- Orders (seeded manually for the PoC)
create table public.orders (
  order_number    text primary key,
  customer_name   text not null,
  customer_email  text not null,
  product         text not null,
  purchase_date   date not null,
  amount_eur      numeric(10,2) not null check (amount_eur >= 0),
  delivery_status public.delivery_status not null,
  created_at      timestamptz not null default now()
);

-- Tickets
create sequence public.ticket_number_seq start 1001;

create table public.tickets (
  id                   uuid primary key default gen_random_uuid(),
  ticket_number        text not null unique
                         default ('T-' || nextval('public.ticket_number_seq')::text),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  order_number         text not null references public.orders(order_number),
  customer_name        text not null,
  customer_email       text not null,
  message              text not null,
  image_url            text,
  language             text,
  department           public.ticket_department,
  sentiment            text check (sentiment in ('Positive', 'Neutral', 'Negative')),
  sentiment_strength   numeric(4,3) check (sentiment_strength between 0 and 1),
  sentiment_confidence numeric(4,3) check (sentiment_confidence between 0 and 1),
  urgency              public.ticket_urgency not null default 'Low',
  ai_summary           text,
  ai_draft_reply       text,
  final_reply          text,
  answer_found_in_kb   boolean,
  refund_requested     boolean not null default false,
  refund_amount        numeric(10,2),
  injection_detected   boolean not null default false,
  rule_applied         text,
  status               public.ticket_status not null default 'New',
  status_reason        text,
  handled_by           text
);

create index tickets_order_number_idx on public.tickets (order_number);
create index tickets_status_idx       on public.tickets (status);
create index tickets_created_at_idx   on public.tickets (created_at desc);

-- Knowledge base chunks (text-embedding-3-large = 3072 dims; no ANN index: pgvector caps vector indexes at 2000 dims)
create table public.kb_documents (
  id         bigint generated always as identity primary key,
  content    text not null,
  metadata   jsonb not null default '{}'::jsonb,
  embedding  extensions.vector(3072),
  created_at timestamptz not null default now()
);
create index kb_documents_source_idx on public.kb_documents ((metadata->>'source'));

-- Logs
create table public.security_log (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  source_field  text not null,
  original_text text not null,
  reason        text not null,
  detector      text,
  order_number  text,
  ticket_number text
);

create table public.error_log (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  workflow_name text,
  workflow_id   text,
  node_name     text,
  error_message text,
  execution_id  text,
  execution_url text
);

-- Approved support staff
create table public.support_staff (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text,
  role       public.staff_role not null default 'agent',
  created_at timestamptz not null default now()
);

-- updated_at trigger
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_set_updated_at
before update on public.tickets
for each row execute function public.set_updated_at();
