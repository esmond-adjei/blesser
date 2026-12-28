# Deployment

`api` and `worker` share one image (`api/Dockerfile`); the compose command decides the role. `webapp` is its own image (`webapp/Dockerfile`, Node 26 build served by nginx).

```bash
# Full stack
docker compose up -d --build db api worker webapp   # web app on :8080, api on :8000

# Backend only
docker compose up -d --build db api worker

# More workers (the queue is Postgres-backed and safe to scale)
docker compose up -d --scale worker=3
```

The API publishes port 8000 on `127.0.0.1` only (`API_BIND`); browsers reach it through the web app's nginx at `/api`. Request bodies are capped at 1 MB by the API (`MAX_REQUEST_BYTES`) and 2 MB by nginx, except Apply kit uploads: 16 MB by the API and 17 MB by nginx.

## Production

`docker-compose.prod.yml` runs the images that the Images workflow publishes for AMD64 and ARM64 when `deploy` is pushed. It sets `APP_ENV=production`, publishes no ports, and refuses to start while a required setting is missing. Set `IMAGE_PREFIX` and a release `IMAGE_TAG` (`sha-` and the short commit SHA), then:

```bash
docker compose -f docker-compose.prod.yml up -d
```

Point the public proxy at `webapp:80`, `admin:80` and `edge:80`.

## A server with Coolify

`docker-compose.server.yml` puts the production stack behind a Traefik that is already running on a network named `coolify`. One nginx, `edge`, is public and serves three addresses: the site, the member app and the admin console.

First time:

1. Point an A record for each address at the server.
2. Create `blesser-deploy/.env` on the server (mode 600) with the settings below, `COMPOSE_FILE=docker-compose.prod.yml:docker-compose.server.yml`, `IMAGE_PREFIX`, `IMAGE_TAG`, `SITE_HOST`, `APP_HOST` and `ADMIN_HOST`.
3. Set the GitHub variables `VITE_SITE_URL`, `VITE_ADMIN_URL` and `BLESSER_CONTACT_EMAIL`, which are built into the web app.

Each release: push `deploy`, wait for the Images workflow, then

```bash
ops/release.sh <short commit SHA>
```

It backs up, pulls, restarts and waits until everything is healthy. Pass an earlier SHA to go back, as long as no migration ran in between.

## Wiring

Two modes:

- **Same origin (the compose default):** build the web app with `VITE_API_URL` empty; nginx forwards `/api` to `api:8000`.
- **Split origins:** bake `VITE_API_URL=https://<api-host>` into the web app image, expose the API behind TLS (`API_BIND=0.0.0.0` or a proxy), list the web app's origin in `CORS_ORIGINS`, and set `PUBLIC_API_URL` so calendar subscription links point at the API.

## Before going live

- `AUTH_SECRET`: a long random value. It signs sessions and encrypts calendar links; changing it signs everyone out and invalidates every calendar link.
- `SECRETS_KEY`: a Fernet key that encrypts ID and passport numbers. Losing or changing it makes them unreadable, so keep a copy away from the server.
- `LLM_API_KEY` and a search key (`TAVILY_API_KEY` or `BRAVE_API_KEY`): without them scans fail. The API logs a warning at startup when either is missing.
- `APP_BASE_URL`: the public web app URL, used in emails and calendar events.
- `MAIL_BACKEND=smtp` and the `SMTP_*` settings ([email.md](email.md)), so verification, resets and reminders reach people.
- `OPS_ADMIN_EMAILS`: comma-separated verified member accounts promoted to admin at startup, so someone can sign in to the admin console and review submissions.
- Optional: `OPPORTUNITY_SWEEP_EMAIL`, the account staff scan schedules run as (schedules are set in the admin console), VAPID keys for push ([notifications.md](notifications.md)), Google sign-in ([sign-in-providers.md](sign-in-providers.md)).

Scans cost model tokens and search calls. Each account may start 3 scans an hour and 10 a day (set in the admin console), and a follow-up on a finished scan counts as one, and each scan saves at most `MAX_OPPORTUNITIES_PER_RUN` opportunities.

## Persistent storage

Accounts, listings and applications live in Postgres, on the `blesser_pgdata` volume. Uploaded documents live on `blesser_applicant_uploads`. Back both up as in [backups.md](backups.md).

## Local model (Ollama)

Set `LLM_PROVIDER=ollama`, `LLM_MODEL` to a model with tool calling, and `OLLAMA_MAX_CONCURRENCY` to the server's `OLLAMA_NUM_PARALLEL`, so workers send as many calls as it runs. A 32k context window is plenty.

## Migrations

Schema changes ship as Alembic revisions in `api/alembic/versions/` and are applied when the API boots, under a database lock, so several copies can start together. The worker waits for the API. `0001_baseline` is the whole schema; add a revision for every model change:

```bash
make revision MSG="what changed"   # autogenerate from the models, then review it
```

`tests/test_migrations.py` checks a fresh upgrade, a downgrade cycle, and that the models and migrations agree.
