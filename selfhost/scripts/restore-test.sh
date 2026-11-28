#!/usr/bin/env bash
# Proves the latest hometech backup restores: loads it into a scratch database inside the
# same Postgres container, compares row counts with the live database, then drops it.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
CONTAINER="${CONTAINER:-hometech-postgres}"
SCRATCH="restore_test_$(date +%s)"

dump="$(ls -1t "$BACKUP_DIR"/hometech-*.dump 2>/dev/null | head -1 || true)"
[[ -n "$dump" ]] || { echo "No hometech-*.dump in $BACKUP_DIR – run backup.sh first." >&2; exit 1; }
echo "Restoring $dump into $SCRATCH …"

psql_() { docker exec -i "$CONTAINER" psql -U postgres -X -q -t -A "$@"; }
cleanup() { psql_ -d postgres -c "drop database if exists $SCRATCH" >/dev/null; }
trap cleanup EXIT

psql_ -d postgres -c "create database $SCRATCH"
docker exec -i "$CONTAINER" pg_restore -U postgres -d "$SCRATCH" --no-owner --exit-on-error < "$dump"

query="select 'orders', count(*) from orders union all
       select 'tickets', count(*) from tickets union all
       select 'security_log', count(*) from security_log union all
       select 'error_log', count(*) from error_log union all
       select 'kb_documents', count(*) from kb.kb_documents union all
       select 'staff users', count(*) from \"user\" order by 1"

live="$(psql_ -d hometech -c "$query")"
restored="$(psql_ -d "$SCRATCH" -c "$query")"
printf '%-14s %8s %8s\n' table live restored
paste -d'|' <(echo "$live") <(echo "$restored") | awk -F'|' '{printf "%-14s %8s %8s\n", $1, $2, $4}'

if [[ "$live" == "$restored" ]]; then
  echo "RESTORE OK – row counts match."
else
  echo "Row counts differ (expected if data changed after the backup was taken)." >&2
  exit 2
fi
