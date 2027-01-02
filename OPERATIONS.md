# RT-Billing runtime and recovery

Current provider: SQLite through Prisma 5.22.0. The three migrations are `20260614062328_init`, `20261211024000_ledger_tariff_snapshot`, and `20261225120000_multi_rt`. PostgreSQL/Coolify is a future direction, not an operational claim. Use a single API instance with a persistent local SQLite volume; do not share it across replicas or use network storage.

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

For local self-registration, set `REGISTRATION_OPEN=true` and `WEB_URL=http://localhost:3000`, and leave `SMTP_URL` unset so the API prints the password link to its console (non-production only: `development` and `test`). `REGISTRATION_OPEN` defaults to `false`.

## Production configuration (D-26)

The API validates its configuration at startup and refuses to start with invalid values. Production (`NODE_ENV=production`) requires all of the following explicitly:

| Variable | Production requirement |
|---|---|
| `DATABASE_URL` | `file:` path on the persistent volume, for example `file:/data/rtbilling.db` |
| `JWT_SECRET` | Private signing key of at least 32 characters; the `.env.example` placeholder is rejected |
| `JWT_EXPIRES_IN` | Duration of at least 1 second (`24h`, `15m`, bare seconds, etc.) |
| `WEB_URL` | Explicit public `https://` origin used in email links; `http://`, loopback hosts (including trailing-dot forms and `127.0.0.0/8`), unspecified addresses (`0.0.0.0`, `[::]`), credentials, paths, query, and fragments are rejected |
| `CORS_ORIGIN` | Explicit comma-separated origin list; each entry must be an origin without credentials/paths/query/fragments. Wildcards are always rejected. Non-loopback origins must use `https://`. Explicit loopback `http://localhost`, `http://127.0.0.1` (or another `127.0.0.0/8` address), or `http://[::1]` is allowed only for local container/acceptance runs; unspecified addresses such as `0.0.0.0` or `[::]` are not treated as loopback. |
| `TRUST_PROXY` | Explicit integer from 0 to 10: `0` for a direct connection, `1` behind one host reverse proxy (more hops only when that many proxies are actually trusted) |
| `REGISTRATION_OPEN` | Defaults to `false`. Setting `true` additionally requires `SMTP_URL`, `MAIL_FROM`, and an `https://` `WEB_URL`. |
| `SMTP_URL` / `MAIL_FROM` | Optional. If `SMTP_URL` is set, `MAIL_FROM` is required and `SMTP_URL` must start with `smtp://` or `smtps://`. |

`docker-compose.yml` requires `JWT_SECRET`, `WEB_URL`, and `CORS_ORIGIN` to be exported and passes `TRUST_PROXY` through (default `0`). Set `TRUST_PROXY=1` when the API sits behind one host reverse proxy. `NEXT_PUBLIC_API_URL` is a build-time web variable; changing runtime web environment variables does not rewrite the static export.

**Explicit no-mail mode.** In production without `SMTP_URL`, startup logs one warning: `[mail] disabled: SMTP_URL not set; email-dependent features are disabled`. In this mode:

- `POST /api/v1/auth/forgot-password` and `POST /api/v1/account/email` answer `503` with `Layanan email belum dikonfigurasi. Hubungi pengurus RT.` before creating or changing any token, password, or account state.
- `POST /api/v1/auth/register` remains gated by `REGISTRATION_OPEN`, which cannot be enabled in production without SMTP.
- `POST /api/v1/auth/password-link` and `POST /api/v1/auth/set-password` keep working for tokens that already exist.
- The mail transport throws instead of silently succeeding, and the API never claims an email was sent when email is disabled. Non-production without SMTP prints the mail text to the console in `development` and `test` (the onboarding e2e fixture runs with `NODE_ENV=test` and reads the preview from the API log); `production` never prints mail text and rejects with `MAIL_DISABLED`.

**Account recovery procedure.** With SMTP configured, use **Lupa password** (a 1-hour link for an active account, 24 hours for a pending registration) or **Ganti email** in Pengaturan RT (current password required; the old address is notified). Without SMTP, email recovery is unavailable by design (`forgot-password` and `account/email` answer 503); use the manual operator procedure under "Multi-RT upgrade and account recovery" below, including its no-SMTP token step, and record the out-of-band identity check. In-app admin recovery (account management and role administration) requires schema and API changes and is deferred to R3; do not claim an email was sent when no-mail mode is active.

## Multi-RT upgrade and account recovery (2026-12-25)

Migration `20261225120000_multi_rt` adds `Rt` and `PasswordToken`, adds required `rtId` to `User`, `Household`, `BillType`, and `BillRecord`, and assigns legacy rows to one RT named "RT Pertama". An empty database gets no RT. All legacy values, including amounts, status, `paidAt`, and tariff snapshots, are preserved. The previous API version is not compatible with this schema.

New environment variables:

| Variable | Default | Purpose |
|----------|---------|---------|
| `REGISTRATION_OPEN` | `false` | Allow public self-registration; only `true`/`false` |
| `WEB_URL` | `http://localhost:3000` (non-production) | Public web origin used in email links; production requires an explicit `https://` origin (see Production configuration) |
| `SMTP_URL` | unset | SMTP connection URL; when unset, non-production (`development`/`test`) prints mail text to the API console and production runs in explicit no-mail mode |
| `MAIL_FROM` | unset | Sender address for SMTP mail |
| `TRUST_PROXY` | `0` (non-production) | Express `trust proxy` hop count (0..10) for per-IP rate limits behind a reverse proxy; production requires it explicitly |

Production validation is described under "Production configuration (D-26)" above. Keep `REGISTRATION_OPEN=false` until public launch is authorized. Login is rate-limited per IP and per normalized account identifier; registration, forgot-password, and email-change requests are rate-limited per IP, and outbound mail is throttled per normalized recipient across all mail types. The limiter and mail-throttle stores are in memory: counters reset on restart and are per process, so run a single API instance or move to a shared store before scaling out.

**One-time re-login.** JWTs now carry `sessionVersion`, and `requireAuth` loads the user and `rtId` from the database on every request. Tokens issued before this version have no matching `sessionVersion` and are rejected. Every user must log in once after the upgrade; no data is lost.

**Rollback.** The new schema is not backward compatible with the previous API. To roll back, stop the API, restore a consistent backup taken before the migration (see below) into a fresh volume/path, and start the previously recorded compatible API image with the matching web artifact. Do not drop columns or edit the datasource provider to force an old image onto the new schema.

**Old accounts without email.** Legacy accounts keep their username and password and can still log in. Password recovery by email is unavailable until the account has an email address. With SMTP configured, the manager can add one through Pengaturan RT → Ganti email (current password required); without SMTP, Ganti email answers 503 and the operator sets the verified email in the manual recovery step below. Until then, use the manual procedure below if the password is lost.

**Manual recovery when email and password are both lost.** The application cannot prove ownership of an RT without either factor, so an operator must verify the owner out of band and record the evidence (identity check, RT address, request channel, date, operator) before changing anything.

1. Record the owner evidence and the target account (`User.id`, current `username`, `rtId`, RT name).
2. Create a consistent backup with `python3 scripts/sqlite-backup.py SOURCE_DB NEW_BACKUP_DB` and verify it.
3. Stop the API so no request can write while the account changes.
4. In one SQLite transaction, set `username` to the owner's verified new email (lowercase), set `passwordHash` to `'!'`, increment `sessionVersion`, and delete that account's `PasswordToken` rows:

```sh
sqlite3 /path/to/rtbilling.db <<'SQL'
BEGIN IMMEDIATE;
UPDATE "User"
   SET username = 'pemilik-baru@contoh.id',
       passwordHash = '!',
       sessionVersion = sessionVersion + 1
 WHERE id = '<user-id>';
DELETE FROM "PasswordToken" WHERE userId = '<user-id>';
COMMIT;
SQL
```

5. With SMTP configured, start the API and verify `/health`, then ask the owner to use **Lupa password** with the new email. The account is active (`passwordHash` is non-null), so the link lasts 1 hour; setting the new password bumps `sessionVersion` again and ends any remaining sessions.
6. Without SMTP (production no-mail mode), email endpoints answer 503, so while the API is still stopped create one single-use password link directly. Generate a random 32-byte token and its sha256 hex hash, then replace the account's `PasswordToken` rows with a `password` token that expires in 1 hour. Run this from `apps/api-server` with `DATABASE_URL` set to the database:

```sh
TOKEN="$(node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))")"
TOKEN_HASH="$(node -e "console.log(require('node:crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "$TOKEN")"
USER_ID='<user-id>' TOKEN_HASH="$TOKEN_HASH" node -e "
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const now = new Date();
prisma.\$transaction([
  prisma.passwordToken.deleteMany({ where: { userId: process.env.USER_ID } }),
  prisma.passwordToken.create({ data: {
    userId: process.env.USER_ID, purpose: 'password', tokenHash: process.env.TOKEN_HASH,
    newEmail: null, expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
  } }),
]).then(() => prisma.\$disconnect()).catch(async (error) => {
  console.error(error.name); await prisma.\$disconnect(); process.exit(1);
});
"
```

7. Record the token hash and issuance in the evidence (not the raw token), start the API and verify `/health`, then give the owner the link out of band (in person or through the approved channel): `<WEB_URL>/buat-password/#token=<token>`, where `<WEB_URL>` is the production `WEB_URL` origin. `POST /api/v1/auth/password-link` and `POST /api/v1/auth/set-password` work without SMTP; the token is single-use, expires after 1 hour, and setting the password bumps `sessionVersion` and ends remaining sessions. Record the delivery in the evidence and discard the raw token once used or expired.

Never set `passwordHash` to `NULL`: a null hash marks the account as not yet activated, so a public registration with that email could replace the manager name, RT name, and WhatsApp number. `'!'` is not a valid bcrypt hash, so login stays impossible until the owner resets the password.

## Container artifacts

```sh
export JWT_SECRET='<private-signing-key-at-least-32-characters>'
export CORS_ORIGIN='http://localhost:3000'  # explicit loopback http for local Compose only
export WEB_URL='https://billing.example'    # non-loopback https placeholder for local Compose; use the real public https origin in production
export TRUST_PROXY=0                        # 1 behind one host reverse proxy
export NEXT_PUBLIC_API_URL='http://localhost:3001'
export ALLOW_LOCAL_API=true  # local Compose only
docker compose build
docker compose up -d
curl --fail http://localhost:3001/health
curl --fail http://localhost:3000/login/
```

The API container runs with `NODE_ENV=production`, so it enforces the production configuration rules above. For local Compose, `WEB_URL` must still be an explicit non-loopback `https://` origin: production rejects loopback and unspecified hosts even with `https://`, and `WEB_URL` only appears in email links (local containers run in no-mail mode by default). `CORS_ORIGIN` may be an explicit loopback `http://` origin. Without `SMTP_URL` the container runs in explicit no-mail mode and prints the `[mail] disabled` startup warning; email endpoints answer 503.

Use a task-specific `docker compose -p <name>` when sharing a host. Default ports bind loopback; change API_PORT/WEB_PORT to unused ports and update both origins accordingly. Never reuse an occupied port. The web target serves export through nginx on container port 80, mapped to WEB_PORT. NEXT_PUBLIC_API_URL must be the API origin reachable by the browser, not a Docker service hostname. It is embedded during build; changing runtime web environment variables does not rewrite static JS. The image forces NEXT_PUBLIC_DEMO_MODE=false. CORS_ORIGIN must match the web origin exactly. `/health` returns 503 when the database schema cannot be queried, and exposes no database details. `docker compose down` keeps data; `down -v` destroys it and is not routine shutdown.

The root Dockerfile has independent `api`/`web` build targets using `npm ci`. Use `podman build --format docker --target <target>` on Podman to retain image healthcheck metadata. An OCI build can omit HEALTHCHECK; do not treat a running container as healthy without HTTP verification. Podman artifact acceptance does not prove Docker Compose itself ran.

For rootless Podman, `docker compose` delegates to a Compose provider. A task-local `podman-compose` can be selected with `PODMAN_COMPOSE_PROVIDER=/absolute/path/to/venv/bin/podman-compose`; no host installation is required. Record both engine and provider versions. Passing this path exercises the Compose file on Podman, not the Docker Engine or Coolify. Keep healthchecks with `BUILDAH_FORMAT=docker` when building through that provider. Validate `up`, both healthchecks, HTTP/browser requests and persistence across `down`/`up` before accepting the stack.

## Cloudflare Pages Direct Upload demo (DAN-52)

Cloudflare Pages Direct Upload replaces Render for the authorized public frontend demo. Build and upload only `apps/admin-web/out`; do not start the API or touch SQLite/resident data. Keep the existing static export configuration unchanged. Demo changes stay in localStorage for the browser profile and origin, survive logout and can be seen by later users of that profile. Use invented login values and synthetic data only, with a fresh profile or cleared site storage for isolation.

Build from an isolated checkout of protected `main` after the relevant PR passes `verify` and is merged. The root npm lockfile is authoritative. Export demo mode so it applies to both commands: a prefix on `npm ci` alone does not set it for the following build.

```sh
export NEXT_PUBLIC_DEMO_MODE=true
npm ci --include=dev && npm -w @rt-billing/admin-web run build
```

Before uploading, count all files recursively in `out/` (require fewer than 20,000), record the largest file (require less than 25 MiB), and verify `out/404.html` exists. Next.js can generate this file without a custom `not-found.tsx`; only add a simple custom 404 through a PR if the export lacks it. With no catch-all rewrite, a top-level `404.html` prevents Pages from treating unknown paths as SPA routes. The obsolete `public/_redirects` fallback has been removed; ensure a fresh export contains no stale `_redirects` file.

Serve the export on an unused loopback port, for example:

```sh
python3 -m http.server 3412 --bind 127.0.0.1 --directory apps/admin-web/out
```

Record actual HTTP codes before upload and repeat against the assigned HTTPS URL afterward:

| Check | Required result |
|-------|-----------------|
| `/login/` | 200 |
| `/dashboard/` | 200 |
| `/households/` | 200 |
| An actual JS/CSS file under `/_next/` | 200 with the correct content type |
| An unknown path such as `/acceptance-path-does-not-exist/` | 404 |
| Browser demo login, direct navigation and reload | Working dashboard/households |
| Browser network during those flows | No requests to localhost or API endpoints on the public site; local checks allow only the static test origin |

Stop the local helper when checks finish. Local HTTP success is not evidence of public deployment.

Check Wrangler identity before any upload. This repository has no Wrangler dependency; the commands below pin the CLI used for this task without changing the application lockfile.

```sh
CI=true WRANGLER_SEND_METRICS=false npx --yes wrangler@4.173.1 whoami
```

Check only the presence of `CLOUDFLARE_API_TOKEN` (legacy `CF_API_TOKEN`) or API-key/email variables, never print their values. If the stored session is expired and no usable credential exists, **stop before upload**. Do not run `wrangler login` in the non-interactive agent run, invent credentials, or write them into the repository. An operator can authenticate in an interactive terminal with `npx --yes wrangler@4.173.1 login`, then run `whoami` and resume DAN-52. For token-based automation, securely inject `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` into the runner; scope the token to the intended account with **Account / Cloudflare Pages / Edit**. Do not send token values in task comments.

After valid identity/account access and local acceptance are established, inspect the authorized account's projects. Reuse `rt-billing-demo` if it is the intended Direct Upload project; if absent, create it with production branch `main`:

```sh
npx --yes wrangler@4.173.1 pages project list
npx --yes wrangler@4.173.1 pages project create rt-billing-demo --production-branch main
```

Run `project create` only when the project is absent. Select the intended account explicitly when needed; never repurpose a different existing project. Direct Upload projects cannot later switch to Git integration in place. Upload the accepted export from merged `main`:

```sh
npx --yes wrangler@4.173.1 pages deploy apps/admin-web/out --project-name rt-billing-demo --branch main
npx --yes wrangler@4.173.1 pages deployment list --project-name rt-billing-demo
```

Record the returned `*.pages.dev` URL, deployment ID, Git SHA and repeated public acceptance results. The branch flag targets production even when the operator's local branch name differs. Do not claim the site is live until its real URL responds with 200 and the acceptance checks pass. Changes to `NEXT_PUBLIC_*` require rebuilding and redeploying; this demo does not host an API or database.

Provider references: [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), [Pages routing and 404 behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/), [API token permissions and CI environment](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).

## Render Static Site demo (historical, not in use)

**Cancelled by the operator on 12 December 2026 in favor of Cloudflare Pages Direct Upload.** Keep `render.yaml` as historical configuration pending a separate operator decision; do not apply its Blueprint or continue the old Composio authentication path. The following setup records the prior approach and is not the current deployment procedure.

The root `render.yaml` defines one free Render Static Site for the frontend only. It builds the existing Next.js multi-page export in browser demo mode. Demo login accepts any non-empty username and password; use invented values, never a real password. All demo changes stay in that browser profile's localStorage and are visible to subsequent users of the same browser profile and origin, including after logout. Use a fresh browser profile or clear this site's storage when isolation is needed; clearing storage also removes its demo changes. This is a public demo, not a real billing service or an online backend. Do not enter resident information or real payment data.

After the configuration PR passes the required `verify` check and is merged into protected `main`, open [New Blueprint](https://dashboard.render.com/select-repo?type=blueprint) in the authorized Render workspace, select `daniam-id/rt-billing` and `main`, and review the root `render.yaml`. Confirm the resource is a **Static Site**, with no paid plan, API, database, preview environments or custom domain. Apply only that frontend resource. A GitHub connection or Blueprint saved in the dashboard does not prove a successful deployment; record the deployment SHA and assigned HTTPS URL after Render reports success.

For manual **New Static Site** setup, use the same settings:

| Setting | Value |
|---------|-------|
| Repository / branch | `https://github.com/daniam-id/rt-billing` / `main` |
| Root Directory | Leave empty (repository root; use the root npm lockfile) |
| Build Command | `npm ci --include=dev && npm -w @rt-billing/admin-web run build` |
| Publish Directory | `apps/admin-web/out` |
| Environment | `NODE_VERSION=20`, `NEXT_PUBLIC_DEMO_MODE=true` |
| Auto-Deploy | After CI Checks Pass (`autoDeployTrigger: checksPass`) |

Do not set a start command or a catch-all rewrite to `/index.html`. Next.js exports route directories with `index.html` because `trailingSlash` is enabled; Render serves those files directly. A catch-all rewrite can hide missing pages or return HTML for missing JavaScript assets. After deployment, verify `/login/`, `/dashboard/` and `/households/` by direct navigation and reload, demo login/logout, successful `/_next/` JS/CSS responses and no browser requests to an API or localhost. Also verify an unknown path remains a 404. The initial deployment and subsequent deployments need their own acceptance checks; CI gating alone is not deployment verification.

All `NEXT_PUBLIC_*` values are embedded at build time. Changing demo mode or the API origin requires a new build and deployment. A later real API needs separate authorization and an HTTPS origin verified from the user's browser, `NEXT_PUBLIC_DEMO_MODE=false`, `NEXT_PUBLIC_API_URL=https://<authorized-api-origin>` and the matching API `CORS_ORIGIN`. Never put secrets in public variables. SQLite remains with the single persistent API instance described above; this Static Site neither hosts nor migrates that database.

Provider references: [Next.js static export on Render](https://render.com/docs/deploy-nextjs-app), [Blueprint specification](https://render.com/docs/blueprint-spec), [Static Site routing](https://render.com/docs/static-sites).

## Validation

```sh
npx playwright install chromium
npm test
npm run typecheck
npm run lint
NEXT_PUBLIC_API_URL=http://127.0.0.1:3001 ALLOW_LOCAL_API=true npm run build
```

Frontend unit tests use Playwright fixtures and a loopback dev server on 3411. The e2e onboarding suite (`npm -w @rt-billing/admin-web run test:e2e`) starts a real API on 3413 with a temporary SQLite database, `REGISTRATION_OPEN=true`, and no SMTP, then runs the web dev server on 3412 and reads password links from the API stdout. Backend tests use disposable SQLite files and separate processes for concurrency. No tests load a real `.env` or real database. Ensure 3411, 3412, and 3413 are free before their respective runs.

Run frontend tests and `next build` sequentially: both write `apps/admin-web/.next`.

For actual container/browser/SQLite acceptance, install the Python `playwright==1.57.0` package in a task-local virtualenv, activate it, and run `npm run test:acceptance` with Podman available. This builds both images with a free loopback API port, starts unique containers/volumes, exercises CRUD/initialize/meter/pay/reset/KPI, records browser origin requests, restarts persistence, backs up to a fresh volume and starts the pinned API image again. It prints an evidence directory containing a report, screenshot, browser network log and synthetic backup. Test containers and volumes are removed in `finally`; image artifacts/evidence remain for inspection. No production operation is implied.

To reuse verified artifacts, set `ACCEPTANCE_API_IMAGE` and `ACCEPTANCE_WEB_IMAGE` to immutable image IDs and `ACCEPTANCE_API_PORT` to the free loopback port embedded in the web build. Set `ACCEPTANCE_ROLLBACK_API_IMAGE` to a separately recorded compatible API image for a version-switch exercise. When omitted, the report explicitly records `distinctArtifacts: false`: restarting the same image proves recovery, not a version switch. The API image includes its TypeScript configuration for the explicit non-production `npm run prisma:seed` command. Restore uses root only inside the disposable rootless container to read the private backup and sets the restored file owner to `node`; normal API execution stays unprivileged.

## SQLite WAL journal mode and single connection (D-05)

The adopted SQLite configuration for the single API instance is Prisma `connection_limit=1` with WAL journal mode. Prisma always appends `connection_limit=1` to `file:` URLs. On startup the API runs `PRAGMA journal_mode=WAL` for `file:` database URLs and verifies the returned mode is `wal`; if the database cannot enter WAL mode the process logs a sanitized startup error and exits before listening. Non-`file:` URLs are left untouched. The step is idempotent: an existing WAL database stays WAL.

WAL persists in the database file header. While the API is running, SQLite keeps sidecar files `<db>-wal` and `<db>-shm` beside the database in the same persistent volume. Keep the whole volume together; do not delete, move, or copy the sidecars independently, and do not place the database on network storage. After a clean shutdown the sidecars may disappear or remain; committed transactions are always in the database or its WAL.

Backups must use `python3 scripts/sqlite-backup.py SOURCE_DB NEW_BACKUP_DB`; its online backup API reads committed WAL contents and verifies integrity. Never copy only the live `.db` file while the API is running, because recent committed writes may still be in `<db>-wal`. Restore a backup into a fresh volume/path as described below; startup re-enables WAL on the restored database. Rolling back is restoring a verified backup with a compatible API image, not changing journal mode. This is a journal-mode setting, not a schema migration.

## Consistent backup, fresh restore and artifact rollback

Before a change, record the application Git SHA, immutable API/web image IDs or digests, migration status (`prisma migrate status`), DB backup time and checksum. Keep image artifacts accessible; a tag alone is mutable. Establish schema compatibility before rollback. The snapshot migration copies the current tariff to legacy rows while preserving ledger values; it cannot reconstruct past tariff provenance.

1. Create a consistent backup with `python3 scripts/sqlite-backup.py SOURCE_DB NEW_BACKUP_DB`. It uses SQLite's online backup API, includes committed WAL contents, verifies integrity, and refuses to overwrite an existing destination. The source must exist; failures exit nonzero. Restrict backup access and retain it off the database volume according to the approved retention policy. Never copy only a live `.db` while a WAL may contain committed writes; keep any `-wal`/`-shm` sidecars on the same volume and never copy them separately.
2. Verify the backup: `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, migration history, table counts, household/type relations, exact amounts, paymentStat and paidAt. Compare a transactionally consistent manifest from the backup, not independent queries racing ongoing writes. For no-loss cutover, stop writes before the backup or use an approved replay procedure.
3. Stop the affected API before changing its database. Restore into a **new** writable volume/path; preserve the original volume. Set ownership for container user `node` (UID 1000), and point DATABASE_URL at the restored file. Do not overwrite a live SQLite file, transplant a WAL from another database, or blindly run destructive migrations.
4. Start the recorded immutable API image only if compatible with the restored schema/data. Startup `migrate deploy` applies pending migrations; an older image is safe only after reviewing its expected schema and writes. Restore the matching static web artifact built for the selected API origin. This is artifact rollback, not schema downgrade. Do not reverse the tariff migration by dropping snapshot columns.
5. Verify health, login, reads, exact Paid values/timestamps and idempotent replay, fresh initialize/meter/pay, clean reset and blocked reset with Paid. Record elapsed recovery from stopping the affected service until readiness/critical checks, last included write, omitted writes and any replay/reconciliation needed. Keep the original database until an authorized person approves cleanup.

Synthetic acceptance measures elapsed recovery and deliberately omits one household written after backup; it proves zero ledger-row loss for that fixture. These measurements are not business RTO/RPO targets and do not establish production recovery readiness. Baseline `main` predates snapshot enforcement; rolling the new database back to that code is not validated or recommended. Use a tested immutable compatible release or restore a separately verified pre-change backup and reconcile later writes under explicit authorization.

## Audit tarif setelah bug pemisah ribuan (2026-12-30)

Sejak 2026-12-11 sampai perbaikan 2026-12-30, formulir ubah tarif membaca `55.000` sebagai 55. Formulir tambah iuran tidak terkena untuk bentuk itu. Hanya tarif di atas 0 dan di bawah 1.000 yang mungkin terdampak.

1. Buat cadangan dengan `python3 scripts/sqlite-backup.py SOURCE_DB NEW_BACKUP_DB`.
2. Audit cadangan itu dengan `python3 scripts/audit-rates.py NEW_BACKUP_DB`. Skrip membuka database hanya-baca.
3. `KUAT` berarti iuran yang sama pernah bertarif sekitar 1.000 kali lebih besar. `PERIKSA` berarti nilainya kecil dan bisa saja memang benar.
4. Cocokkan tiap baris dengan keputusan tarif RT dan uang yang benar-benar diterima.

Kode keluar: 0 tidak ada temuan, 1 ada yang perlu ditinjau, 2 gagal dijalankan. Skrip tidak mengoreksi data. Tagihan lunas adalah catatan pembayaran; koreksinya perlu keputusan bendahara, bukan pembaruan massal.

## Kegagalan build Vercel sejak 2026-12-27

**Akar masalah:** proyek Vercel `rt-billing-admin-web` tidak memberi `NEXT_PUBLIC_API_URL` HTTPS yang valid saat build. PR #16 menambahkan penjaga di `apps/admin-web/next.config.js` yang menolak build seperti itu, supaya situs tidak terbit tanpa alamat API.

| Bukti | Hasil |
| --- | --- |
| Status Vercel di #15 (`249c852`) dan #16 (`44a0b35`) | Sukses, lalu gagal, dan gagal pada tiap commit sesudahnya yang diperiksa |
| Build lokal `249c852` tanpa variabel | Berhasil |
| Build lokal `44a0b35` tanpa variabel | `NEXT_PUBLIC_API_URL wajib diisi dengan origin yang valid saat build.` |
| Build lokal kode terbaru dengan API HTTPS, atau dengan mode demo | Berhasil |

Log Vercel asli belum dibaca karena akun CLI yang tersedia tidak punya akses ke proyek itu. Pastikan pesannya sama sebelum menutup masalah ini.

**Akibat:** Vercel tidak menerbitkan kode baru sejak #15. Situs produksinya, bila masih aktif, memakai build lama tanpa alamat API dan masih memuat bug tarif `55.000`.

**Perbaikan** ada di pengaturan proyek Vercel, bukan di kode. Jangan melemahkan penjaganya. Pilih satu:

1. Layanan nyata: isi `NEXT_PUBLIC_API_URL` dengan origin API HTTPS yang disetujui.
2. Demo: isi `NEXT_PUBLIC_DEMO_MODE=true`.
3. Tidak dipakai: putuskan integrasi Vercel supaya PR tidak terus bertanda gagal.

## Public web release checklist

**Syarat sebelum rilis produksi:** audit tarif historis pada cadangan database produksi sudah dijalankan dan tiap temuannya diputuskan bendahara (lihat bagian audit tarif). Hasil dari data simulasi tidak menggantikan syarat ini.

The static export reads configuration during the build. Rebuild for every origin or mode change. The local development server can use localhost. The production build rejects a missing API origin, credentials, paths, query strings, fragments and trailing slashes. Use lower-case HTTPS origins without a default port. No client variable may contain a secret.

| Build target | Configuration |
| --- | --- |
| Local integration | Supply NEXT_PUBLIC_API_URL=http://127.0.0.1:3001 and ALLOW_LOCAL_API=true to the build. This exception is for loopback only. |
| Synthetic demonstration | Set NEXT_PUBLIC_DEMO_MODE=true. The adapter stores sample data in the browser. Never enter real resident data. No registration or email delivery is provided. |
| Real service | Set NEXT_PUBLIC_DEMO_MODE=false and NEXT_PUBLIC_API_URL to the approved public API origin. Leave ALLOW_LOCAL_API unset. |
| Public indexing | Only after approval, set NEXT_PUBLIC_SITE_URL to the final HTTPS web origin and INDEX_PUBLIC_SITE=true. Check the canonical, share image and sitemap in the exported HTML and files. |

Only the landing page can opt in to indexing. Account forms and protected pages always inherit noindex. The demo and Vercel previews stay noindex. Leave indexing off for all preview environments and enable Vercel system environment variables so VERCEL_ENV is available. Keep crawlers able to read the metadata. Continue to enforce API authorization independently.

Vercel should use apps/admin-web as the project root with monorepo dependencies available, its vercel.json headers and the out directory. Confirm the actual root and output settings before release. The legacy Cloudflare Pages demo uses public/_headers with a global noindex. The separate Render blueprint remains a demo. Docker uses nginx. A main commit does not establish which revision or configuration is deployed on any provider.

For a real service, check the browser network log on /daftar/ for an HTTPS request to the configured origin at /api/v1/auth/registration. Verify the API health response and exact CORS_ORIGIN, WEB_URL, SMTP_URL and MAIL_FROM separately. Leave REGISTRATION_OPEN=false until the owner approves enabling registration. With authorization, test delivery, link redemption, login and a first synthetic bill end to end. Check actual provider response headers on direct navigation and refresh. Do not infer delivery, crawler indexing or availability from a successful build.

Owner decisions pending before public release include operator identity, support contact, privacy policy, terms, any free-period conditions, production origins, registration and indexing. Replace the disclosure in the service section only with confirmed information. No payment correction workflow is included.
