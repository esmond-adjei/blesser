#!/usr/bin/env bash
# One backup set per run: a Postgres dump and an archive of the uploaded documents,
# with local retention and an optional off-site copy. Schedule daily (cron/systemd).
#
#   ops/backup.sh                      # the compose `db` service and uploads volume
#   UPLOADS_DIR=api/uploads ops/backup.sh    # uploads in a plain directory instead
#   BACKUP_DIR=/srv/backups KEEP_DAYS=14 OFFSITE="rclone copy {} remote:blesser" ops/backup.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
DB_SERVICE="${DB_SERVICE:-db}"
PGUSER="${POSTGRES_USER:-blesser}"
PGDB="${POSTGRES_DB:-blesser}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="$BACKUP_DIR/blesser-$STAMP.dump"
FILES="$BACKUP_DIR/blesser-$STAMP.uploads.tar.gz"
UPLOADS_VOLUME="${UPLOADS_VOLUME:-blesser_applicant_uploads}"
umask 077

mkdir -p "$BACKUP_DIR"
docker compose exec -T "$DB_SERVICE" pg_dump -U "$PGUSER" -d "$PGDB" -Fc --no-owner > "$OUT.part"
mv "$OUT.part" "$OUT"
echo "backup: wrote $OUT ($(du -h "$OUT" | cut -f1))"

# After the dump, so every document the dump knows about is already on disk.
if [[ -n "${UPLOADS_DIR:-}" ]]; then
  tar -C "$UPLOADS_DIR" -czf "$FILES.part" .
elif docker volume inspect "$UPLOADS_VOLUME" >/dev/null 2>&1; then
  docker run --rm -v "$UPLOADS_VOLUME:/uploads:ro" postgres:16-alpine tar -C /uploads -czf - . > "$FILES.part"
else
  echo "backup: FAIL: no uploads volume $UPLOADS_VOLUME; set UPLOADS_DIR to the uploads directory" >&2
  exit 1
fi
mv "$FILES.part" "$FILES"
echo "backup: wrote $FILES ($(du -h "$FILES" | cut -f1))"

if [[ -n "${OFFSITE:-}" ]]; then
  # OFFSITE is a command template; {} is replaced with each file's path.
  for file in "$OUT" "$FILES"; do
    eval "${OFFSITE//\{\}/\"$file\"}"
  done
  echo "backup: copied off-site"
fi

find "$BACKUP_DIR" \( -name 'blesser-*.dump' -o -name 'blesser-*.uploads.tar.gz' \) -mtime +"$KEEP_DAYS" -print -delete | sed 's/^/backup: pruned /'
