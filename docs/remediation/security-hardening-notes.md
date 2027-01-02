# R1 security and stability notes

Operational details for the runtime changes in R1.2, R1.5, R1.6, and R1.8. The operational procedures live in `OPERATIONS.md`; this file records the decisions, tradeoffs, and limits of the implementation.

## R1.2 — SQLite configuration (D-05)

- Adopted configuration: `connection_limit=1` for `file:` URLs plus WAL journal mode. The benchmark (RTBI-56) showed the baseline failing concurrent writes with P1008/5xx/timeouts while `connection_limit=1` alone met correctness and WAL + `connection_limit=1` met the latency SLO with lower median write latency.
- Startup runs `PRAGMA journal_mode=WAL` and verifies the returned mode is `wal`; a non-`file:` URL is skipped; a non-WAL result aborts startup with a sanitized error (name/code only, no connection string). The step is idempotent.
- WAL keeps `-wal` and `-shm` sidecars beside the database. Backups must use `scripts/sqlite-backup.py` (online backup API includes committed WAL rows); restoring into a fresh volume/path re-enables WAL on startup.
- Limit: WAL assumes a single API process on local storage. Do not run multiple replicas or place the database on network storage.

## R1.5 — Production configuration and no-mail mode (D-26)

- Production requires: `JWT_SECRET` ≥ 32 characters and not the `.env.example` placeholder; explicit `https://` `WEB_URL` without loopback/credentials/path; explicit `CORS_ORIGIN` list with no wildcard, https for non-loopback hosts, and explicit loopback http allowed only for local container/acceptance; explicit integer `TRUST_PROXY` 0..10. Non-production defaults (`WEB_URL=http://localhost:3000`, `CORS_ORIGIN=http://localhost:3000`, `TRUST_PROXY=0`) remain.
- No-mail mode: production without `SMTP_URL` logs one startup warning (`[mail] disabled: SMTP_URL not set; email-dependent features are disabled`). `POST /auth/forgot-password` and `POST /account/email` return 503 `Layanan email belum dikonfigurasi. Hubungi pengurus RT.` before touching tokens or account state. `register` remains gated by `REGISTRATION_OPEN` (which requires SMTP in production). `password-link` and `set-password` keep working for existing tokens. The mail transport rejects with `MAIL_DISABLED` instead of resolving silently.
- Non-production behavior: `development` without SMTP prints the mail text to the console (local onboarding); `test` without SMTP sends nothing and logs nothing. SMTP-configured behavior is unchanged (202 responses).
- Frozen frontend: `lupa-password` and `pengaturan` (email change) handle non-2xx responses through `getErrorMessage` and show an error alert, so a 503 never displays a success message. No frontend files changed.
- Recovery: with SMTP, use Lupa password or Ganti email. Without SMTP, email recovery is unavailable by design; use the manual operator procedure in `OPERATIONS.md`. In-app admin recovery requires schema/API work and remains an R3 dependency.

## R1.6 — Mail throttle, password-link pre-validation, login limits

- Outbound mail throttle: in-memory sliding window, 3 attempts per normalized recipient per hour across register, forgot-password, email-change links and notices. Quota is reserved before token issuance or invalidation. When over the limit, the request skips token changes and sending, logs `[mail] suppressed` with `purpose` and `reason` only (no recipient/subject), and keeps the uniform 202 response. A new registration whose recipient is over the limit creates no RT/user rows.
- Tradeoffs: the throttle counts attempts, so a request for an unknown email consumes quota for that address (prevents probing and repeat work); counters are per process and reset on restart (single-instance MVP); notices to an old address are suppressed independently if that address is over its own limit, while the link to the new address still sends. An attacker who knows a username can consume its login failure budget (20 failures / 15 min) and temporarily lock that account out; this is the cost of a per-account limiter without a shared store and is revisited in R3/R5 with shared storage and recovery flows.
- `set-password` pre-validates token existence, expiry, purpose, and new-email availability before `bcrypt.hash`, then keeps the atomic single-use transaction that re-validates, deletes the token, updates the user, and bumps `sessionVersion`. Invalid, expired, used, or conflicting tokens therefore do not trigger bcrypt work; the token remains untouched on pre-validation failure.
- Login has two limiters: per-IP 10 failed attempts / 15 min (existing) and per normalized username (`trim().toLowerCase()`, fallback IP) 20 failed attempts / 15 min, both with `skipSuccessfulRequests` and the same 429 message. Both stores are in memory.

## R1.8 — Input validation (D-25, NEW-33)

- Billing periods accept only years 2000–2100 (`YYYY-MM`), enforced by the shared `periodSchema`/`assertPeriod` used by initialize, reset, records, and dashboard. `overdueCutoff` returns `null` for years below 100 so legacy invalid rows are not shifted by `Date.UTC` two-digit-year mapping.
- Request bounds: tokens max 256 characters, login username max 254, login password max 200, path ids max 100. Existing household, meter, bill-type, RT, registration, and account bounds are unchanged. No stored data is trimmed or migrated; valid flows keep their status and shape.
