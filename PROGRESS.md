# PROGRESS.md — RT-Billing Admin Dashboard

> Track every progress made by AI before GitHub commits. **MUST update before every commit.**

---

## Project Timeline

| Date | Phase | Summary |
|------|-------|---------|
| 2026-06-14 | Planning | PRD finalized, ARCHITECTURE.md written, rt-billing-mvp.md plan created |
| 2026-06-14 | Init | technical_overview.md, AGENTS.md, PROGRESS.md created |
| 2026-06-14 | Refactor | Replaced top Navbar with fixed left Sidebar (w-64) + scrollable main area; mobile slide-out sheet |
| 2026-12-11 | DAN-39 Backend | Atomic SQLite billing transitions, frozen tariff snapshots, validated tariff API, Overdue-only KPI, regression runner and real lint |
| 2026-12-11 | DAN-40 Integration | Integrated DAN-39/DAN-41, SQLite runtime/readiness, explicit synthetic seed, unified tests, real browser/container acceptance and fresh-volume recovery |
| 2026-12-12 | DAN-38 QA follow-up | Recovered reviewed integration 0378144; fixed Inter variable collision after reproducing five failing glyph tests. All 63 regressions, typecheck, lint and builds passed. Compose build/up/health/CRUD/ledger persistence and production Inter at 360/1440px passed on Podman 5.8.2 + task-local podman-compose 1.6.0. Repeated recovery preserved 39 ledger rows in 15.024s. Independent follow-up remains required; no release/deployment approval. |
| 2026-12-12 | DAN-50 GitHub CI | Fast-forwarded main to verified beb55a6. Added the verify job for main pull requests and pushes: Node 20, npm ci, Prisma generate, workspace typecheck and build; read-only contents permission, cancellable concurrency and a 20-minute timeout. No lint step. Clean-clone validation passed; GitHub Actions acceptance is recorded in DAN-50. |
| 2026-12-12 | DAN-48 Admin polish | Refined five admin routes from immutable beb55a6: navigation, headers, consolidated KPIs, table/form hierarchy, semantic states and mobile controls. Fixed trailing-slash/segment active navigation and field-error focus. Preserved backend, landing and financial guards. |
| 2026-12-12 | DAN-47 Integration | Applied reviewed DAN-48 source on the fixed lead branch while retaining DAN-50 CI. Fresh typecheck, lint, both builds and all 40 browser regressions passed. Visual and managed browser/API acceptance remain open. |

---

## Completed

### DAN-47: local integration, acceptance pending

- Integrated `8e28dc3` and provenance correction `1fbf188` onto `d53ffd9` without changing the assigned branch or rewriting its history. Resolved the PROGRESS timeline conflict by retaining both CI and frontend entries. Application source, browser tests and gallery generator match reviewed `1fbf188`; the existing CI workflow remains unchanged.
- Verified the submitted bundle and archive SHA-256, bundle prerequisites, and all 80 PNG checksums/dimensions. The 26 matched pairs have identical route, viewport, period, state and fixture provenance. All 26 delivered baseline images are reconstructions; original pre-edit captures remain unavailable.
- Lead validation on the integrated source: workspace typecheck, lint and both production builds passed; all 40 browser regressions passed against the static export with synthetic API fixtures, including F1, payment uncertainty, Paid guards, snapshot money, keyboard navigation, responsive layouts and actual Chrome 200% zoom. The single lead Impeccable scan returned `[]`. Frontend's separate 28 real-HTTP/SQLite API results and QA's 24 browser results remain attributed to their handoffs, not new lead executions.
- Acceptance remains incomplete: the official viewer omitted image pixels; the lead cannot give an aesthetic verdict. Managed service startup returned HTTP 422 because workspace commands are unconfigured; no alternative preview was started. Live browser/API integration is unverified. Text contrast checks cover only main content on four admin routes at desktop width, not all login/sidebar/dialog/error states or touch targets; no full WCAG claim is made.
- Final report, source bundle/patch, validation logs and review links are delivered through DAN-47. Backend, database/provider, landing, manifests and CI are unchanged. No push, merge, deployment, production data or new tooling/service purchase.

### DAN-48: admin flow polish and review evidence

- Baseline `beb55a674d6d4055de37af3a6ee277745bbc6ae9`, tree `cf30728cc2dcb9233a8c9f4695cf1684532a0de9`; verified integrated bundle SHA-256 `288017077e5bdc6eef28371b54c9d30b1e03496a4c1fe7db36ca3c3a13c3f120`. Kept the harness-owned task branch; no push, merge or deployment.
- Preserved Inter, white/slate/blue, border-only surfaces and Page-Hook-Axios. Refined login spacing, shell orientation/skip link, page headers and period/action grouping, consolidated semantic KPI summary, aligned tabular amounts, responsive table toolbars, read-only ledger, rate forms and household dialogs. Pending, Overdue and Paid retain text labels and distinct treatment. Household validation now associates and focuses the invalid field.
- F1 verified with direct `/dashboard/` load and client navigation on desktop/mobile, rendered active background and `aria-current="page"`; `/households-other/` stays inactive and nested household segments activate correctly.
- Final workspace typecheck, lint and both builds passed. Recovery handoff reran all 40 frontend regressions successfully, including captures. Existing disposable real-HTTP/SQLite API suite: 28 passed again. Preserved uncertain-payment status checks, pending/stale behavior, paid meter locks, zero-consumption payments, exact money and tariff snapshots. No backend or landing source changes.
- Verified 360/390/768/1440 CSS viewports, local keyboard table scrolling, Tab/Enter/Escape and focus restoration, computed text contrast, bundled Inter glyphs, clean browser console and reduced motion. Actual Chrome settings zoom at 200% produced a 720px CSS viewport and devicePixelRatio 2 across all five routes. The single Impeccable detector run returned `[]`.
- The interrupted run recorded 10 pre-edit baseline captures and 16 critical-state reconstructions, but its scratch files did not survive and no attachment was saved. Recovery recreated all 26 baseline views from immutable `beb55a6`; every replacement is explicitly marked reconstruction with its actual capture time. The final 26 views use the same synthetic fixture/period/viewport. Default captures now honor the reconstruction flag, and the gallery derives original/reconstructed counts from metadata. `scripts/polish-gallery.mjs` verifies PNG dimensions/checksums and pair metadata, and emits an offline gallery, standalone HTML and manifest. Reproduction and prompt upload requirements are in `OPERATIONS.md`; evidence is handed off through DAN-48.
- Limitations: the official image viewer omitted pixels, so visual acceptance remains outstanding for QA/lead. Managed runtime start returned HTTP 422 because workspace commands are unconfigured. Browser checks used the production static export with API fixtures; actual HTTP API tests ran separately in their existing bounded disposable runner. Live browser/API integration and a managed preview were not claimed.

### Phase: Planning & Documentation
- [x] PRD v1.0.0 finalized (`prd.md`)
- [x] System architecture documented (`ARCHITECTURE.md`)
- [x] MVP implementation plan created (`rt-billing-mvp.md`) — 9 tasks, 4 priority tiers
- [x] Technical overview generated (`technical_overview.md`)
- [x] AGENTS.md created with project context and conventions
- [x] PROGRESS.md initialized

### Phase: Implementation
- [x] **Task 1: Monorepo Scaffold** — pnpm workspace root, both app `package.json`/`tsconfig`, `.env.example`, `.gitignore`
- [x] **Task 2: Prisma Schema + Seed** — 4 models (User, Household, BillType, BillRecord) with composite unique/index; bcryptjs-hashed admin + 3 bill types + 5 households seed
- [x] **Task 3: Express + Auth + Middleware** — Zod env config (auto-detect .env in root/cwd/local), JWT auth guard, Zod validate wrapper, global error handler, `POST /api/v1/auth/login`
- [x] **Task 4: Billing & Household API** — initialize/reset/meter/pay endpoints, household CRUD, dashboard KPI aggregation, periods list
- [x] **Task 5: Frontend Scaffold + Auth** — Next.js layout with Inter font, Zustand auth store (localStorage persistence), Axios with JWT interceptor, TanStack Query provider, login page
- [x] **Task 6: Dashboard + KPI + Transactions** — PeriodSelector, KPIGrid (4 cards), TransactionTable with status/type/search filters, Dashboard page wiring it all
- [x] **Task 7: Meter Editor + Households** — inline MeterEditor for PDAM rows (client+server validation), HouseholdTable with create/edit/delete modal, `/households` page
- [x] **Task 8: Docker Compose + Dockerfiles** — root multi-stage Dockerfile (api + nginx-served static web), `docker-compose.yml` with postgres+api+web healthchecks, nginx.conf for SPA routing, `.dockerignore` files
- [x] **Task 9: Navbar + Polish + Route Guards** — Navbar with active-tab highlight + logout, `(app)` route group with ProtectedShell, ErrorBoundary in root layout, `/invoices` and `/ledger` pages
- [x] **Refactor: Sidebar Layout** — Replaced top Navbar with fixed left Sidebar (`w-64 h-screen`, `bg-canvas border-r border-border`), scrollable `<main>` on the right, mobile slide-out sheet via hamburger. Active route uses `bg-blue-50` + 3px brand left bar. User/Logout pinned to bottom of sidebar. Files: `Sidebar.tsx` (new), `ProtectedShell.tsx` (rewritten), `Navbar.tsx` (deleted).

### Historical adaptations (superseded operational guidance)
- SQLite was selected during initial development. DAN-40 retains it across current schema, migrations and Compose; PostgreSQL requires a separately authorized migration, not a provider/URL edit.
- Switched `bcrypt` → `bcryptjs` (pure JS, no native compile needed for gcc/python).
- Created `.env` files in `apps/api-server/` and `apps/admin-web/` (gitignored) from `.env.example`.

### Smoke test (live)
- [x] `GET /health` → 200 OK
- [x] `POST /api/v1/auth/login` → 200 + JWT
- [x] Unauth `GET /api/v1/households` → 401
- [x] Auth `GET /api/v1/households` → 5 records (Budi Santoso, Siti Aminah, Joko Widodo, Dewi Lestari, Ahmad Fauzi)
- [x] `POST /api/v1/billing/initialize` for 2026-06 → 12 records (4 active × 3 bill types), totalBilled = IDR 300,000
- [x] Re-initialize 2026-06 → 409 Conflict
- [x] `PUT /api/v1/billing/pay/:id` → paymentStat="Paid", paidAt set; dashboard updates to totalCollected=50000, collectionRate=0.1667
- [x] `GET /api/v1/dashboard?period=2026-06` → correct KPI aggregation
- [x] `GET http://localhost:3000/login/` → serves HTML with title "RT-Billing Admin", "Sign in" form
- [x] Both servers listening: API :3001, Web :3000

---

## File Manifest

```
RT-Billing/
├── package.json                          # pnpm workspace root
├── pnpm-workspace.yaml
├── docker-compose.yml
├── Dockerfile                            # Multi-stage: api + static web (nginx)
├── .env.example
├── .gitignore
├── .dockerignore
├── apps/
│   ├── api-server/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .gitignore
│   │   ├── .dockerignore
│   │   ├── prisma/
│   │   │   ├── schema.prisma             # User, Household, BillType, BillRecord
│   │   │   └── seed.ts                   # admin/admin123, 3 bill types, 5 households
│   │   └── src/
│   │       ├── index.ts                  # Express bootstrap
│   │       ├── config/env.ts             # Zod-validated env
│   │       ├── lib/prisma.ts             # Singleton Prisma client
│   │       ├── middleware/
│   │       │   ├── auth.ts               # JWT guard
│   │       │   ├── validate.ts           # Zod request wrapper
│   │       │   └── errorHandler.ts       # Global handler (HttpError, Zod, Prisma)
│   │       ├── services/
│   │       │   ├── auth.service.ts
│   │       │   ├── household.service.ts
│   │       │   ├── billing.service.ts    # initialize/reset/meter/pay
│   │       │   └── dashboard.service.ts  # KPI aggregation
│   │       ├── routes/
│   │       │   ├── auth.ts               # POST /login (public)
│   │       │   ├── households.ts         # CRUD
│   │       │   ├── billing.ts            # initialize/reset/meter/pay/records
│   │       │   └── dashboard.ts          # GET /?period, GET /periods
│   │       └── types/index.ts            # HttpError, ApiResponse helpers
│   │
│   └── admin-web/
│       ├── package.json
│       ├── tsconfig.json
│       ├── next.config.js                # output: 'export'
│       ├── tailwind.config.ts            # Clean SaaS tokens
│       ├── postcss.config.js
│       ├── next-env.d.ts
│       ├── nginx.conf                    # SPA routing
│       ├── .gitignore
│       ├── .dockerignore
│       └── src/
│           ├── app/
│           │   ├── layout.tsx            # Root: Inter, Providers, ErrorBoundary
│           │   ├── providers.tsx         # QueryClientProvider + AuthHydrator
│           │   ├── login/page.tsx        # Public
│           │   └── (app)/                # Protected route group
│           │       ├── layout.tsx        # ProtectedShell
│           │       ├── page.tsx          # Dashboard
│           │       ├── households/page.tsx
│           │       ├── invoices/page.tsx
│           │       └── ledger/page.tsx
│           ├── components/
│           │   ├── Navbar.tsx
│           │   ├── ProtectedShell.tsx
│           │   ├── ErrorBoundary.tsx
│           │   ├── KPIGrid.tsx
│           │   ├── PeriodSelector.tsx
│           │   ├── TransactionTable.tsx
│           │   ├── MeterEditor.tsx
│           │   ├── HouseholdTable.tsx
│           │   └── ui/
│           │       ├── index.tsx         # Button, Input, Select, Badge, Th, Td, EmptyState
│           │       └── Modal.tsx
│           ├── context/
│           │   ├── useAuthStore.ts       # Zustand + localStorage
│           │   └── AuthHydrator.tsx
│           ├── hooks/
│           │   ├── useBilling.ts         # useDashboard, useBillingRecords, usePeriods
│           │   ├── useMutations.ts       # initialize, reset, markPaid, updateMeter
│           │   └── useHouseholds.ts
│           ├── lib/
│           │   ├── axios.ts              # Axios + JWT interceptor + 401 redirect
│           │   └── queryClient.ts
│           └── styles/globals.css        # Tailwind + Clean SaaS resets
```

---

## Next: Phase X Verification

After `npm install` and `docker compose up --build`, run:
- [ ] `npm -w @rt-billing/api-server run build` — must compile clean
- [ ] `npm -w @rt-billing/admin-web run build` — must compile clean
- [ ] `curl -X POST http://localhost:3001/api/v1/auth/login -d '{"username":"admin","password":"admin123"}' -H 'Content-Type: application/json'`
- [ ] Smoke test initialize → meter → pay → dashboard flow
- [ ] UI audit: no shadows, white canvas, slate borders, Inter font, dense tables
- [ ] No purple/violet hex codes

---

## Pending (from rt-billing-mvp.md)

- [ ] Task 1: Monorepo Scaffold + Workspace Config
- [ ] Task 2: Prisma Schema + Seed Script
- [ ] Task 3: Express Server + Auth + Middleware
- [ ] Task 4: Billing & Household API Routes
- [ ] Task 5: Frontend Scaffold + Auth Layer
- [ ] Task 6: Dashboard + KPI Grid + Transaction Table
- [ ] Task 7: PDAM Meter Editor + Household Management
- [ ] Task 8: Docker Compose + Dockerfiles
- [ ] Task 9: Navbar + Polish + Route Guards
- [ ] Phase X: Final Verification

---

## Bug Fixes

### DAN-39: ledger, tariff and financial contract

- SQLite remains the actual provider (Prisma 5.22.0); PostgreSQL/Coolify remains a deployment direction, not a provider switch in this change.
- Initialize, reset, meter and pay acquire the SQLite writer lock before reading eligibility and finish in one transaction. Concurrent initialize returns a controlled 409; reset either deletes the entire unpaid period or rejects it. A payment after a winning reset returns 404.
- Paid records reject meter/amount/notes edits (409), and replay preserves the original amount and timestamp. Variable payment requires two bounded, integral, ordered meter readings and an amount consistent with the frozen tariff. Raw SQLite readings are validated before payment because Prisma Int reads truncate legacy fractional values.
- New `ratePerUnitSnapshot` (Decimal serialized as a string) and `chargeTypeSnapshot` freeze calculations from initialization, including unpaid records. Migration `20261211024000_ledger_tariff_snapshot` preserves existing ledger fields verbatim and copies the current BillType tariff/type into legacy snapshots. Historical tariff provenance was never stored and cannot be reconstructed; legacy totals are not recalculated. Inconsistent unpaid legacy variable records require explicit valid meter entry before payment.
- Authenticated `GET /api/v1/bill-types` and `PUT /api/v1/bill-types/:id` expose tariff/activation changes. PUT accepts only `ratePerUnit` (decimal string or number) and `isActive` (boolean); it cannot change charge metadata. New tariffs apply to future initialization. Envelopes remain `{ok:true,data}` / `{ok:false,error,details?}`. Pay includes `id`, `paymentStat`, `paidAt`, `totalAmount`; `GET /billing/records?period=YYYY-MM` confirms a lost-response replay.
- All period inputs enforce YYYY-MM with months 01-12; array/object query values return 400. Dashboard arrears now sum only Overdue, with separate `paidCount`, `pendingCount`, and `overdueCount`. Composite uniqueness and both Restrict relations are retained and exercised against live synthetic databases.
- Money arithmetic uses Prisma Decimal, never binary-float multiplication. Rates and per-record amounts are limited to 0..999999999.99 with at most two fractional digits; values outside the range/precision are rejected without rounding or mutation. This keeps at most 11 significant decimal digits within SQLite NUMERIC round-trip precision and follows the pre-existing two-digit KPI presentation. Meters are 0..2147483647 (Prisma Int); multiplication overflow is rejected. KPI sums accumulate in Decimal and retain the numeric response contract, rejecting absolute totals above 9999999999999.99 (15 significant digits) with 422 so the JSON number preserves cents. These technical bounds were raised on the task for lead/business review; existing data is not reset or silently normalized.
- Real ESLint replaces the placeholder. `tsconfig.build.json` preserves `node dist/index.js`; strict typecheck also covers seed/tests, fixing the previous rootDir/include conflict. `createApp()` is exported from `src/app.ts` without listening; the start entry remains `src/index.ts`. JWT checks verify HS256 and required identity/expiry claims. Error responses/logs no longer expose raw Prisma query details.
- Regression runner: `npm -w @rt-billing/api-server test` (Node test runner + existing tsx). Disposable synthetic SQLite databases and loopback ephemeral HTTP ports only; workers use separate processes/Prisma connections. Coverage includes auth/session, household CRUD/Restrict, both pay/reset orders and races, meter/pay races and replay, active cross-product initialization, legacy migration preservation, decimal limits, malformed inputs, tariffs and mixed-status KPI. Run `npm -w @rt-billing/api-server run typecheck`, `run build`, and `run lint` for the companion checks.
- Minimum new direct lint declarations reuse versions already in the root lock: eslint 8.57.1 and @typescript-eslint/parser/eslint-plugin 8.61.0. Root package-lock is intentionally unchanged for lead integration; `npm ci --workspace @rt-billing/api-server --include-workspace-root=false --ignore-scripts` was verified with the existing lock. No real database, shared .env, production, merge or deployment was used.
- Verification on Node 24.15.0 / SQLite 3.45.0: 25 tests passed, zero failures; strict typecheck, build, ESLint, Prisma validation and diff whitespace checks passed. Baseline reproductions had six ledger/KPI failures, three process-race failures, HTTP array-period/Restrict/tariff failures and the legacy fractional-meter payment defect. A final boundary probe caught cent loss below Number.MAX_SAFE_INTEGER cents; the conservative numeric KPI range is now explicitly tested at and above its threshold. Acceptance is scoped to this SQLite backend; lead integration and independent QA use the delivered commit.

---

## Notes

### DAN-47 visual corrections (2026-12-12)

- Applied the new five-item assignment on the existing DAN-47 branch, with a separate 120-minute budget and 20:30 WIB deadline. Baseline is immutable local integration `f22cea11b0ed2077f2dd76085c79a828e4b16233`; no project/control-plane configuration, production, push or deployment changes.
- Household validation now renders directly under its invalid field with the existing `aria-describedby` ID, `aria-invalid` and `role="alert"`. `noValidate` lets the existing Zod validation handle genuinely empty required fields as well as whitespace; native required-field interception previously prevented the requested inline error. House Number gap was 353 px mobile / 321 px desktop and is now 4 px at both widths; Head of Family uses the same local error slot. Non-field API errors remain at form level.
- Household and transaction scroll instructions render only when data rows are present, including filtered read-only ledger results. DOM checks at 360/1440 px return null for the hint in empty states and retain one hint in populated states.
- Mobile drawer content now uses a full-height flex column through the Modal wrapper/body. The panel grows from 240/328 px to 326/328 px; footer bottom moves from 618 to 899 in a 900 px viewport. Desktop retains its 240 px sidebar. Other modal layout defaults are preserved.
- Mobile KPIs use two columns with semantic contents/order retained, compact padding, and consistent row/column borders. Period toolbar spacing is reduced only at small widths. Transaction Matrix top moves from 911 to 609 px at 360x900, with all four KPIs present and no clipped labels/values. Desktop top remains 438 px.
- Added six focused browser regressions plus opt-in DOM evidence collection. Baseline reproduced all six failures; final full repository run passed 47 frontend, 28 backend and 2 SQLite backup tests. Admin-web static build, strict typecheck and lint passed; Impeccable changed-file detector returned no findings. No dependency or datasource changes.
- Reconstructed all 26 baseline captures and recaptured all 26 current states with fixed document/main/table scroll offsets, route, viewport, fixture hash and period. The gallery generator rejects any mismatch. Fixed viewport origins can leave mobile critical details below the fold on the dense baseline; supplementary detail captures expose those states and are explicitly unpaired. Captions and manifest carry anchors and raw DOM geometry. This is synthetic browser evidence, not live API or independent QA acceptance.
- Separate stale-payment finding: the Overdue row's Mark Paid button has DOM `disabled=true` and a present `disabled` attribute both before and after at 360/1440 px. Its blue appearance did not indicate an enabled payment action; financial behavior was not changed.

### DAN-40 integrated runtime and recovery (2026-12-11)

- Integrated backend deliverable `094c6b3eff8044ee3dce89f6757824712cefad53` and official frontend patch from `f443893c730541d0785cfb37886f94784c669dd9` on baseline `b4178fd6553dcf5b7be00695d0bc3387737435df`. Work stayed in the native managed isolated workspace; no production/shared ledger access, main merge or deployment.
- Compose uses root `api`/`web` targets, nginx port 80, a persistent SQLite volume and loopback host ports. Static API origin is a build argument, demo mode is disabled in the image. DB readiness returns 503 on a missing schema. Startup runs migrations only; explicit non-production seed requires a supplied password and never overwrites existing rows. The API image includes the TypeScript configuration required by its seed command.
- Added backend seed/readiness regressions and a consistent SQLite online backup utility with WAL/overwrite protection tests. Root `npm test` includes backend, frontend and backup tests; resolved duplicate script keys that previously omitted backup tests. Documented setup, single-writer trade-offs, immutable artifacts, fresh-volume restore and compatible rollback in OPERATIONS.md; updated technical overview to match code.
- Fresh combined regression: frontend 28/28, backend 28/28, WAL backup 2/2; typecheck, real ESLint and both builds passed. An initial test run collided with a concurrent Next build, then an orphan test server occupied 3411; stopped only the verified task-owned process and reran sequentially, all green. Do not run build and frontend tests against the same `.next` concurrently.
- Final continuation verification (11 December 2026, run `a8834a12-073a-4d5e-9d5c-45f8aa51e36c`): both root Dockerfile targets built with Podman. API reused matching cached layers; web recompiled the static export. Final images: API `b2dafdc5226a424910cd3d1811f51e3ed86dc5f812ee7f46fffdf0fbd29f50ae`, web `1c1c20e3e831ec5ee5fa282850ef5fdb75403f28ddd2d41b69bdf6411dd7e8e7`, compatible rollback API `4c46f2773bfcc90750917bbe63dbc450751f4f10760e50aa46592b420d138556`. Seven disposable acceptance groups passed. Browser login/reload/logout, dashboard and household mutation used real API origin `http://127.0.0.1:3411`; initialization concurrency, historical tariff, meter/pay replay/reset/KPI and restart persistence passed.
- Final backup at `2026-12-11T14:41:18.531Z` (21:41:18 WIB), SHA-256 `1acea81ce545791c4cf4231334ba6ceb2a51e058e26955b4f2d57c10062523da`: fresh restore matched all columns and migration history for 24 ledger rows, 3 types, 6 households, 1 user and 2 migrations. Recovery from stopping API through restored readiness and critical checks: 13.568 seconds. One deliberately post-backup household omitted, zero ledger rows lost. This supersedes earlier recovery measurements for the final artifact pair; it is synthetic evidence, not business RTO/RPO. Compatible rollback uses distinct artifacts with the same ledger business code/schema; business-code downgrade to baseline main is not validated.
- Final run repeated all 58 regressions, strict typecheck, real ESLint and both builds successfully. Initial frontend execution failed because Chromium was missing; Python Playwright 1.57.0 and Chromium were restored only in task-local temporary storage, then the complete command chain passed. Host Node 24.15.0/Podman 5.8.2; API image Node 20.20.2/Prisma 5.22.0/SQLite 3.45.0; Python backup runtime SQLite 3.47.2. Builds emitted an outdated Browserslist-data warning.
- Docker Compose execution remains unverified because the host has no Compose provider; no global tooling was installed. The API image build used cache, not a cache-free rebuild. Storage remains constrained; no unrelated containers/images/volumes were removed. Final acceptance containers and synthetic volumes were removed; image IDs and downloadable task evidence remain the handoff.
- Existing independent QA DAN-42 remains the verdict gate. This integration does not claim an independent review or approval to merge/deploy. Minor follow-up: align frontend rate-form range/precision hints with backend bounds (invalid values already fail visibly without saving).
- Acceptance evidence and the fixed source revision/patch are deliverables on DAN-40 for existing QA. Keep owner/deadline 12 December 2026 12:00 WIB, QA owner/timebox/deadline and all release gates unchanged. Cumulative active time from interrupted runs cannot be reconstructed reliably here; the two-hour lead timebox risk remains escalated, with no scope reduction or extra budget implied.

- Branch convention: create dedicated branch before major code changes
- Plan file: `rt-billing-mvp.md` is the source of truth for task status
- Update this file **before every commit** with what was changed and why
