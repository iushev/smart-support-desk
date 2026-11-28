#!/usr/bin/env bash
# Daily backup of both databases (hometech + n8n) as compressed custom-format dumps.
# Keeps the last 14 days. Cron (as deploy):
#   15 3 * * * /home/deploy/smart-support-desk/selfhost/scripts/backup.sh >> /home/deploy/backups/backup.log 2>&1
set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
CONTAINER="${CONTAINER:-hometech-postgres}"
KEEP_DAYS="${KEEP_DAYS:-14}"
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

for db in hometech n8n; do
  out="$BACKUP_DIR/${db}-${stamp}.dump"
  docker exec "$CONTAINER" pg_dump -U postgres -d "$db" --format=custom --compress=9 > "$out"
  # a dump that pg_restore cannot list is not a backup
  docker exec -i "$CONTAINER" pg_restore --list > /dev/null < "$out"
  echo "$(date -Is) ok $out ($(du -h "$out" | cut -f1))"
done

find "$BACKUP_DIR" -name '*.dump' -mtime "+$KEEP_DAYS" -delete
