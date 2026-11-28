#!/bin/bash
# Runs once, on the first start of an empty Postgres volume (/docker-entrypoint-initdb.d).
# Creates least-privilege roles and a separate database for n8n's own metadata.
# Passwords come from the container environment (see selfhost/.env.example).
set -euo pipefail

: "${APP_DB_PASSWORD:?APP_DB_PASSWORD is required}"
: "${N8N_APP_DB_PASSWORD:?N8N_APP_DB_PASSWORD is required}"
: "${N8N_DB_PASSWORD:?N8N_DB_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_pw="$APP_DB_PASSWORD" \
  -v n8n_app_pw="$N8N_APP_DB_PASSWORD" \
  -v n8n_pw="$N8N_DB_PASSWORD" \
  -v db="$POSTGRES_DB" <<'SQL'
-- app_user : the Next.js app (reads tickets/orders/logs, limited ticket updates, auth tables)
-- n8n_app  : the n8n workflows (order lookup, ticket/log writes, knowledge base)
-- n8n      : owner of the separate "n8n" database that n8n uses for itself
create role app_user login password :'app_pw';
create role n8n_app  login password :'n8n_app_pw';
create role n8n      login password :'n8n_pw';

create database n8n owner n8n;
revoke all on database n8n from public;

revoke all on database :"db" from public;
revoke create on schema public from public;
grant connect on database :"db" to app_user, n8n_app;
grant usage on schema public to app_user, n8n_app;
SQL
