# Dependency audit and updates (R1.9, D-19, NEW-19, NEW-25)

- Date: 2 January 2027
- Environment: Node v24.24.0, npm 11.21.3, root lockfile `package-lock.json`
- Command used: `npm audit --json` and `npm audit --omit=dev --json`
- Scope: API runtime and development dependencies; frontend (`apps/admin-web`) is frozen by D-18 and its `package.json` was not modified.

## Counts before and after

| Snapshot | Total | Critical | High | Moderate | Low |
|---|---|---|---|---|---|
| Before R1.9 (`910ac05`, R1A head) | 26 | 3 | 13 | 10 | 0 |
| After R1.9 (R1 head) | 17 | 2 | 12 | 3 | 0 |
| Before R1.9, production only (`--omit=dev`) | 11 | 2 | 7 | 2 | 0 |
| After R1.9, production only (`--omit=dev`) | 7 | 1 | 6 | 0 | 0 |

`npm audit fix` was deliberately **not** run wholesale: its dry run would bump `axios` and other packages inside the frozen frontend tree without owner approval. Each update below was applied in an isolated commit and verified with typecheck, lint, build, and the full test suite.

## Applied updates

| Commit | Package(s) | Change | Result |
|---|---|---|---|
| `b2229ce6` | `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser` (API dev) | 8.61.0 → 8.79.0 (same major) | Clears 6 moderate advisories in the API lint toolchain (`@typescript-eslint/*`, `minimatch` under the API tree). The lockfile also dedupes the admin-web lint toolchain to the same version; no admin-web `package.json` change. |
| `7e5e369a` | `express` (API runtime, lockfile within `^4.21.1`) | 4.22.2 → 4.22.3, bringing `qs` 6.15.2 → 6.16.3 and `proxy-addr` 2.0.7 → 2.0.8 | Clears the critical `proxy-addr` IP-spoofing advisory and the moderate `qs` advisories. API `package.json` range unchanged. |
| `f5572063` | `semver` (lockfile; `jsonwebtoken` runtime dependency, also API eslint tooling and an admin-web dev transitive copy) | 7.8.4 → 7.8.6 (and dev-only 6.3.1 → 6.3.2) | Clears the moderate `semver` ReDoS advisory from the API production audit. No `package.json` change. |
| `7024c0e9` | `nodemailer` (API runtime); removed `@types/nodemailer` | 8.0.11 → 11.4.1 (major); nodemailer 11 ships its own TypeScript types | Clears the high `nodemailer` advisory set. Usage is text-only (`createTransport` + `sendMail` with `from/to/subject/text`); typecheck, build, lint, and all API tests pass; built output connects with nodemailer 11 (verified transport error path). |

## Remaining advisories

### API runtime

| Package | Severity | Advisory | Installed | Fix | Applicability and mitigation |
|---|---|---|---|---|---|
| `zod` | High | GHSA-mrhx-c7xc-m3w5 — memory exhaustion while validating oversized constrained collections | 3.25.76 (shared with admin-web runtime) | `zod@4.6.7` (major) | Not applicable to current API code paths: request bodies are limited to 1 MB, every schema uses bounded string lengths and small fixed objects, and no unbounded array/collection schema exists. Fix is a major upgrade shared with the frozen frontend runtime; deferred to a coordinated frontend/API refresh. |

After R1.9 the API server's production dependency tree has no other flagged packages.

### Frontend runtime (frozen, D-18; owner approval required)

These appear in `npm audit --omit=dev` because the root workspace lists `@rt-billing/admin-web` as a dependency and because `next`/`axios` are production dependencies of the static web app. The web artifact is a static export served by nginx; Next server-side features are not deployed, but the browser bundle ships axios.

| Package | Severity | Advisories (primary) | Installed | Fix | Notes |
|---|---|---|---|---|---|
| `next` | Critical | GHSA-p293-qw3h-jr36, GHSA-2xp9-vwfh-vxw4, GHSA-2464-fhr4-w9xw, GHSA-f82v-jwr5-mffw, and other Next.js advisories (DoS, SSRF, cache issues, middleware bypass) | 14.2.15 | `next@16.5.3` (major; also 14.2.x security releases exist for some advisories) | Frozen runtime dependency; requires coordinated frontend refresh and API/web contract check (D-18, D-22). Static export reduces server-side exposure but does not address build-time/browser issues. |
| `axios` | High | GHSA-c29m-xwm3-cm6r, GHSA-mghh-pgcx-3jjj, GHSA-x97p-jq2g-jp4f, GHSA-3pq3-5fj3-cg6v, GHSA-542g-h47m-68v8, GHSA-m8m8-qj5v-23w3, GHSA-r4gj-5m52-g5wh, GHSA-6746-99mh-37fc and others | 1.17.0 | `axios@1.23.0` (in-range for `^1.7.7`, but changes a frontend runtime dependency) | Frozen runtime dependency; the API is the only network target configured by the static app. Owner approval required for a frontend dependency refresh. |
| `follow-redirects` | High | GHSA-q3jh-wrc6-jgq8, GHSA-8r9p-f939-6h3c, GHSA-mrwp-f3q8-3g9p | 1.16.0 (axios transitive) | `follow-redirects@1.16.3` | Same frozen frontend tree as axios. |
| `postcss` | High | GHSA-6g55-p6wh-862q, GHSA-r28c-9q8g-f849, GHSA-qx2v-qp2m-jg93, GHSA-fxqj-rqcc-2cmp | 8.4.31 (nested under next) and 8.5.15 (admin-web dev) | via `next@16.5.3` / frontend refresh | Build-time CSS tooling; not in the API runtime. |
| `source-map-js` | High | GHSA-68fv-2mgg-jv7q | 1.2.1 (postcss transitive) | `source-map-js@1.3.0` via frontend refresh | Build-time CSS tooling. |
| `nanoid` | High | GHSA-28wg-ghj8-5hjv, GHSA-2v37-7h3g-55p8 | 3.3.12 (postcss transitive) | `nanoid@3.3.20` via frontend refresh | Build-time CSS tooling. |

### Frontend development tooling (frozen tree)

These are build/lint-time packages under `apps/admin-web` (not shipped in the API runtime). They are listed for the owner-approved frontend refresh backlog:

| Package | Severity | Installed | Fix | Path |
|---|---|---|---|---|
| `@next/eslint-plugin-next`, `eslint-config-next` | High | 14.2.15 | `eslint-config-next@16.5.3` (major) | admin-web dev |
| `glob` | High | 10.3.10 / 7.2.3 | via `eslint-config-next@16.5.3` (major) | admin-web dev |
| `minimatch` | Moderate | 9.0.9 / 3.1.5 | via `eslint-config-next@16.5.3` (major) | admin-web dev |
| `brace-expansion` | High | 1.1.15 / 2.1.1 | `brace-expansion@1.1.22` / `2.1.8` (lockfile refresh of admin-web dev tree) | admin-web dev |
| `cross-spawn` | Critical | 7.0.6 | `cross-spawn@7.1.2` (or 8.0.0 major; Windows dev-tool command injection) | admin-web dev (eslint/glob) |
| `js-yaml` | High | 4.2.0 | `js-yaml@4.4.1` | admin-web dev (eslint) |
| `browserslist` | High | 4.28.2 | `browserslist@4.30.1` | admin-web dev (autoprefixer) |
| `baseline-browser-mapping` | Moderate | 2.10.37 | `baseline-browser-mapping@2.11.47` | admin-web dev (browserslist) |
| `postcss-selector-parser` | Moderate | 6.1.4 | `postcss-selector-parser@6.1.6` | admin-web dev (tailwind) |

## Frontend frozen backlog (owner approval required, D-18)

Refreshing the admin-web tree (next/axios/postcss and its dev tooling) is a separate owner-approved frontend task. It must keep the frozen visual baseline, rebuild the static export, and verify the API contract together with the backend (D-22). No file under `apps/admin-web` was changed in R1.

## Audit cadence recommendation

- Run `npm audit --json` and `npm audit --omit=dev --json` monthly and before every release; record the counts and triage new advisories in this document.
- Add an automated dependency-update/audit job in CI (Dependabot/Renovate or a scheduled `npm audit` gate) as part of R5 production readiness.
- Keep the API dependency updates isolated per package with the full test suite, typecheck, lint, build, and Python tests before merging.
- Revisit `zod` 4 and the frontend tree refresh together in a coordinated change with owner approval.
