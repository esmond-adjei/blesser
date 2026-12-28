#!/usr/bin/env bash
# Put published images live on the server: ops/release.sh <short commit SHA>
# The server's settings stay in $DIR/.env there; this only changes IMAGE_TAG.
set -euo pipefail

TAG="${1:?usage: ops/release.sh <short commit SHA>}"
HOST="${DEPLOY_HOST:-contabo}"
DIR="${DEPLOY_DIR:-blesser-deploy}"
[[ "$TAG" =~ ^[0-9a-f]{7,40}$ ]] || { echo "release: not a commit SHA: $TAG" >&2; exit 1; }
# The Images workflow publishes tags as sha-<short SHA>.
TAG="sha-${TAG:0:7}"
cd "$(dirname "$0")/.."

ssh "$HOST" "test -f $DIR/.env" || { echo "release: $HOST:$DIR/.env is missing" >&2; exit 1; }
tar -cf - docker-compose.prod.yml docker-compose.server.yml ops/backup.sh ops/nginx | ssh "$HOST" "tar -C $DIR -xf -"
ssh "$HOST" "bash -s" <<REMOTE
set -euo pipefail
cd $DIR
IMAGE_TAG=$TAG docker compose pull -q
if [ -n "\$(docker compose ps -aq api)" ]; then BACKUP_DIR=backups ops/backup.sh </dev/null; fi
sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=$TAG/' .env
docker compose up -d --wait --wait-timeout 180 --remove-orphans
docker compose exec -T edge nginx -s reload </dev/null
docker compose ps --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}'
REMOTE
