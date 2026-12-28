# Backups and restores

A backup is two files with the same timestamp: a Postgres dump, and an archive of the documents members uploaded. Restore them together.

`ops/backup.sh` (`make backup`) writes `blesser-<UTC timestamp>.dump` and `blesser-<UTC timestamp>.uploads.tar.gz` into `BACKUP_DIR` (default `./backups`), keeping `KEEP_DAYS` (default 14). It reads the uploads from the `blesser_applicant_uploads` volume. In development they sit in a directory, so run `UPLOADS_DIR=api/uploads make backup`. Set `OFFSITE` to copy each file elsewhere:

```
OFFSITE="rclone copy {} b2:blesser-backups" make backup
```

The files hold members' documents, so encrypt them off site. Keep `AUTH_SECRET` and `SECRETS_KEY` somewhere else: without them calendar links and ID numbers can't be read after a restore.

Example cron (02:00 UTC):

```
0 2 * * * cd /srv/blesser && BACKUP_DIR=/srv/backups make backup && make backup-verify >> /var/log/blesser-backup.log 2>&1
```

## Verify by restoring

`make backup-verify` loads the newest dump into a throwaway database, checks that the schema matches this checkout, the core tables have rows and every document is in the uploads archive, then drops it. Run it after every schema change and at least weekly.

## Full restore

```
docker compose up -d db
docker compose exec -T db psql -U blesser -c "DROP DATABASE IF EXISTS blesser"
docker compose exec -T db psql -U blesser -c "CREATE DATABASE blesser"
docker compose exec -T db pg_restore -U blesser -d blesser --no-owner < backups/blesser-<stamp>.dump
docker run --rm -i -v blesser_applicant_uploads:/uploads postgres:16-alpine tar -C /uploads -xzf - < backups/blesser-<stamp>.uploads.tar.gz
docker compose up -d api worker webapp
```

Calendar links are encrypted with a key derived from `AUTH_SECRET`: restore with the same secret, or everyone will need a new calendar link.
