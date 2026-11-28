-- Smart Support Desk – self-hosted schema (same model as supabase/migrations, without
-- Supabase-specific RLS/auth/storage/realtime; access is controlled with Postgres roles).
create extension if not exists vector;
-- The n8n PGVector Store node (LangChain) runs CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- pre-installing it means the least-privileged n8n_app role never needs CREATE rights.
create extension if not exists "uuid-ossp";

create type ticket_status as enum (
  'New', 'Auto-answered', 'Waiting for approval', 'Approved & sent',
  'Rejected', 'Manual review', 'Closed'
);
create type ticket_urgency as enum ('Low', 'Medium', 'High');
create type ticket_department as enum (
  'Technical support', 'Returns & refunds', 'Shipping & delivery',
  'Billing & invoices', 'Other'
);
create type delivery_status as enum ('Delivered', 'In transit', 'Not shipped');

create table orders (
  order_number    text primary key,
  customer_name   text not null,
  customer_email  text not null,
  product         text not null,
  purchase_date   date not null,
  amount_eur      numeric(10,2) not null check (amount_eur >= 0),
  delivery_status delivery_status not null,
  created_at      timestamptz not null default now()
);

create sequence ticket_number_seq start 1001;

create table tickets (
  id                   uuid primary key default gen_random_uuid(),
  ticket_number        text not null unique default ('T-' || nextval('ticket_number_seq')::text),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  order_number         text not null references orders(order_number),
  customer_name        text not null,
  customer_email       text not null,
  message              text not null,
  image_url            text,
  language             text,
  department           ticket_department,
  sentiment            text check (sentiment in ('Positive', 'Neutral', 'Negative')),
  sentiment_strength   numeric(4,3) check (sentiment_strength between 0 and 1),
  sentiment_confidence numeric(4,3) check (sentiment_confidence between 0 and 1),
  urgency              ticket_urgency not null default 'Low',
  ai_summary           text,
  ai_draft_reply       text,
  final_reply          text,
  answer_found_in_kb   boolean,
  refund_requested     boolean not null default false,
  refund_amount        numeric(10,2),
  injection_detected   boolean not null default false,
  rule_applied         text,
  status               ticket_status not null default 'New',
  status_reason        text,
  handled_by           text
);
create index tickets_order_number_idx on tickets (order_number);
create index tickets_status_idx       on tickets (status);
create index tickets_created_at_idx   on tickets (created_at desc);

-- Knowledge base for the n8n PGVector Store node (uuid ids, text-embedding-3-large = 3072 dims).
-- Lives in its own schema `kb` owned by n8n_app: the node runs CREATE TABLE IF NOT EXISTS, which
-- needs CREATE on the schema – this way n8n_app gets that right only here, not in `public`.
-- No ANN index: pgvector indexes `vector` up to 2000 dims; exact search is fine for ~10 chunks.
create schema kb;
create table kb.kb_documents (
  id         uuid primary key default gen_random_uuid(),
  content    text not null,
  metadata   jsonb not null default '{}'::jsonb,
  embedding  vector(3072),
  created_at timestamptz not null default now()
);
create index kb_documents_source_idx on kb.kb_documents ((metadata->>'source'));

create table security_log (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  source_field  text not null,
  original_text text not null,
  reason        text not null,
  detector      text,
  order_number  text,
  ticket_number text
);

create table error_log (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  workflow_name text,
  workflow_id   text,
  node_name     text,
  error_message text,
  execution_id  text,
  execution_url text
);

-- updated_at + live updates (replaces Supabase Realtime): the app LISTENs on "tickets_changed".
create function tickets_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger tickets_touch before update on tickets
  for each row execute function tickets_touch();

create function tickets_notify() returns trigger language plpgsql as $$
begin
  perform pg_notify('tickets_changed', new.id::text);
  return null;
end;
$$;
create trigger tickets_notify after insert or update on tickets
  for each row execute function tickets_notify();
