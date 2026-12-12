# RT-Billing runtime and recovery

Current provider: SQLite through Prisma 5.22.0. The two migrations are `20260614062328_init` and `20261211024000_ledger_tariff_snapshot`. PostgreSQL/Coolify is a future direction, not an operational claim. Use a single API instance with a persistent local SQLite volume; do not share it across replicas or use network storage.

## Local synthetic setup

Use Node 20+ and Python 3.10+. The root npm lockfile is authoritative.

```sh
npm ci
npm -w @rt-billing/api-server run prisma:generate
cd apps/api-server
export DATABASE_URL="file:/absolute/disposable/path/synthetic.db"
export JWT_SECRET="disposable-test-signing-key-at-least-16-characters"
export NODE_ENV=test
npx prisma migrate deploy
DEMO_SEED=true DEMO_SEED_PASSWORD='synthetic-password-min-12-chars' npx prisma db seed
```

Seed creates synthetic households (SYN-*), `demo-admin`, and default bill types only when explicitly opted in outside production. Choose a private demo password; no shared default password is installed. Replaying seed never overwrites edited users, households or tariffs. Startup only runs migrations, never seed. Production account provisioning is a separate authorized operation.

## Container artifacts

```sh
export JWT_SECRET='<private-signing-key-at-least-16-characters>'
export CORS_ORIGIN='http://localhost:3000'
export NEXT_PUBLIC_API_URL='http://localhost:3001'
docker compose build
docker compose up -d
curl --fail http://localhost:3001/health
curl --fail http://localhost:3000/login/
```

Use a task-specific `docker compose -p <name>` when sharing a host. Default ports bind loopback; change API_PORT/WEB_PORT to unused ports and update both origins accordingly. Never reuse an occupied port. The web target serves export through nginx on container port 80, mapped to WEB_PORT. NEXT_PUBLIC_API_URL must be the API origin reachable by the browser, not a Docker service hostname. It is embedded during build; changing runtime web environment variables does not rewrite static JS. The image forces NEXT_PUBLIC_DEMO_MODE=false. CORS_ORIGIN must match the web origin exactly. `/health` returns 503 when the database schema cannot be queried, and exposes no database details. `docker compose down` keeps data; `down -v` destroys it and is not routine shutdown.

The root Dockerfile has independent `api`/`web` build targets using `npm ci`. Use `podman build --format docker --target <target>` on Podman to retain image healthcheck metadata. An OCI build can omit HEALTHCHECK; do not treat a running container as healthy without HTTP verification. Podman artifact acceptance does not prove Docker Compose itself ran.

For rootless Podman, `docker compose` delegates to a Compose provider. A task-local `podman-compose` can be selected with `PODMAN_COMPOSE_PROVIDER=/absolute/path/to/venv/bin/podman-compose`; no host installation is required. Record both engine and provider versions. Passing this path exercises the Compose file on Podman, not the Docker Engine or Coolify. Keep healthchecks with `BUILDAH_FORMAT=docker` when building through that provider. Validate `up`, both healthchecks, HTTP/browser requests and persistence across `down`/`up` before accepting the stack.

## Validation

```sh
npx playwright install chromium
npm test
npm run typecheck
npm run lint
npm run build
```

Frontend tests use Playwright fixtures and a loopback dev server on 3411. Backend tests use disposable SQLite files and separate processes for concurrency. No tests load a real `.env` or real database. Ensure 3411 is free before fixture tests.

For an environment without authorized preview services, browser fixtures can read the production static export through Playwright request interception without starting a server. Use an already installed Chrome; this mode does not prove live browser/API integration:

```sh
NEXT_PUBLIC_DEMO_MODE=false NEXT_PUBLIC_API_URL=http://rt-billing.task.local npm -w @rt-billing/admin-web run build
RT_BILLING_STATIC_DIR="$PWD/apps/admin-web/out" PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/absolute/path/to/google-chrome npm -w @rt-billing/admin-web test
```

Set `RT_BILLING_EVIDENCE_DIR` to a task-local output directory and `RT_BILLING_SOURCE_VERSION` to the captured source SHA for the matched default and critical-state captures. They use period `2026-06`, synthetic fixture data, 1440x900/360x900, and reduced motion. The manifest distinguishes the viewport from the shell's internal scroller; supplementary captures expose the table's right side and error states. Capture baseline before editing. If a state must be reconstructed from an immutable baseline, set `RT_BILLING_RECONSTRUCTION=true` and label it as such. After capturing both revisions, run `node scripts/polish-gallery.mjs BEFORE_DIR AFTER_DIR OUTPUT_DIR BASELINE_SHA FINAL_SHA` to verify checksums/paired metadata and produce an offline gallery with original PNGs and a combined manifest. The actual 200% zoom test uses an isolated Chrome profile and removes it afterward.

Upload capture deliverables before leaving a run: run scratch storage may be removed after interruption. A reconstructed replacement must retain its actual capture time and reconstruction flag, including default views; do not describe it as the original pre-edit PNG.

Run frontend tests and `next build` sequentially: both write `apps/admin-web/.next`.

For actual container/browser/SQLite acceptance, install the Python `playwright==1.57.0` package in a task-local virtualenv, activate it, and run `npm run test:acceptance` with Podman available. This builds both images with a free loopback API port, starts unique containers/volumes, exercises CRUD/initialize/meter/pay/reset/KPI, records browser origin requests, restarts persistence, backs up to a fresh volume and starts the pinned API image again. It prints an evidence directory containing a report, screenshot, browser network log and synthetic backup. Test containers and volumes are removed in `finally`; image artifacts/evidence remain for inspection. No production operation is implied.

To reuse verified artifacts, set `ACCEPTANCE_API_IMAGE` and `ACCEPTANCE_WEB_IMAGE` to immutable image IDs and `ACCEPTANCE_API_PORT` to the free loopback port embedded in the web build. Set `ACCEPTANCE_ROLLBACK_API_IMAGE` to a separately recorded compatible API image for a version-switch exercise. When omitted, the report explicitly records `distinctArtifacts: false`: restarting the same image proves recovery, not a version switch. The API image includes its TypeScript configuration for the explicit non-production `npm run prisma:seed` command. Restore uses root only inside the disposable rootless container to read the private backup and sets the restored file owner to `node`; normal API execution stays unprivileged.

## Consistent backup, fresh restore and artifact rollback

Before a change, record the application Git SHA, immutable API/web image IDs or digests, migration status (`prisma migrate status`), DB backup time and checksum. Keep image artifacts accessible; a tag alone is mutable. Establish schema compatibility before rollback. The snapshot migration copies the current tariff to legacy rows while preserving ledger values; it cannot reconstruct past tariff provenance.

1. Create a consistent backup with `python3 scripts/sqlite-backup.py SOURCE_DB NEW_BACKUP_DB`. It uses SQLite's online backup API, includes committed WAL contents, verifies integrity, and refuses to overwrite an existing destination. The source must exist; failures exit nonzero. Restrict backup access and retain it off the database volume according to the approved retention policy. Never copy only a live `.db` while a WAL may contain committed writes.
2. Verify the backup: `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, migration history, table counts, household/type relations, exact amounts, paymentStat and paidAt. Compare a transactionally consistent manifest from the backup, not independent queries racing ongoing writes. For no-loss cutover, stop writes before the backup or use an approved replay procedure.
3. Stop the affected API before changing its database. Restore into a **new** writable volume/path; preserve the original volume. Set ownership for container user `node` (UID 1000), and point DATABASE_URL at the restored file. Do not overwrite a live SQLite file, transplant a WAL from another database, or blindly run destructive migrations.
4. Start the recorded immutable API image only if compatible with the restored schema/data. Startup `migrate deploy` applies pending migrations; an older image is safe only after reviewing its expected schema and writes. Restore the matching static web artifact built for the selected API origin. This is artifact rollback, not schema downgrade. Do not reverse the tariff migration by dropping snapshot columns.
5. Verify health, login, reads, exact Paid values/timestamps and idempotent replay, fresh initialize/meter/pay, clean reset and blocked reset with Paid. Record elapsed recovery from stopping the affected service until readiness/critical checks, last included write, omitted writes and any replay/reconciliation needed. Keep the original database until an authorized person approves cleanup.

Synthetic acceptance measures elapsed recovery and deliberately omits one household written after backup; it proves zero ledger-row loss for that fixture. These measurements are not business RTO/RPO targets and do not establish production recovery readiness. Baseline `main` predates snapshot enforcement; rolling the new database back to that code is not validated or recommended. Use a tested immutable compatible release or restore a separately verified pre-change backup and reconcile later writes under explicit authorization.
