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

The tables in this section summarize the primary advisory per package. The appendix at the end of this document lists every advisory object returned by `npm audit --json`, including all `axios`, `next`, and dev-tooling advisories.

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

## Appendix: full advisory list (`npm audit --json`)

Generated from `npm audit --json` and `npm audit --omit=dev --json` on the R1 head lockfile (2 January 2027): 17 packages, 99 advisories (2 critical, 12 high, 3 moderate); 7 packages appear in the production audit. `Scope` is `prod` when the package is reported by `--omit=dev`, otherwise `dev`. The tables under "Remaining advisories" above summarize the primary advisory per package; this appendix lists every advisory object returned by npm audit.

| Package | Scope | Severity | Advisory | Affected range | Direct/transitive | Fix available |
|---|---|---|---|---|---|---|
| `@next/eslint-plugin-next` | dev | high | via dependency `glob` | `14.0.5-canary.0 - 15.0.0-rc.1` | Transitive | `eslint-config-next@16.5.3` (major) |
| `axios` | prod | moderate | [GHSA-xj6q-8x83-jv6g](https://github.com/advisories/GHSA-xj6q-8x83-jv6g) | `>=1.15.2 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-mmx7-hfxf-jppx](https://github.com/advisories/GHSA-mmx7-hfxf-jppx) | `>=1.0.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-pmv8-rq9r-6j72](https://github.com/advisories/GHSA-pmv8-rq9r-6j72) | `>=1.0.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-mwf2-3pr3-8698](https://github.com/advisories/GHSA-mwf2-3pr3-8698) | `>=1.13.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-gcfj-64vw-6mp9](https://github.com/advisories/GHSA-gcfj-64vw-6mp9) | `>=1.15.2 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-7q8q-rj6j-mhjq](https://github.com/advisories/GHSA-7q8q-rj6j-mhjq) | `>=1.0.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-jqh4-m9w3-8hp9](https://github.com/advisories/GHSA-jqh4-m9w3-8hp9) | `>=1.7.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-f4gw-2p7v-4548](https://github.com/advisories/GHSA-f4gw-2p7v-4548) | `>=1.15.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-42h9-826w-cgv3](https://github.com/advisories/GHSA-42h9-826w-cgv3) | `>=1.0.0 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-hcpx-6fm6-wx23](https://github.com/advisories/GHSA-hcpx-6fm6-wx23) | `>=1.15.1 <1.18.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-vh66-26gq-q6x8](https://github.com/advisories/GHSA-vh66-26gq-q6x8) | `>=1.7.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-9fr6-4gfg-395g](https://github.com/advisories/GHSA-9fr6-4gfg-395g) | `>=1.0.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-c29m-xwm3-cm6r](https://github.com/advisories/GHSA-c29m-xwm3-cm6r) | `>=1.16.1 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-mghh-pgcx-3jjj](https://github.com/advisories/GHSA-mghh-pgcx-3jjj) | `>=1.15.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-x97p-jq2g-jp4f](https://github.com/advisories/GHSA-x97p-jq2g-jp4f) | `>=1.15.1 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-3pq3-5fj3-cg6v](https://github.com/advisories/GHSA-3pq3-5fj3-cg6v) | `>=1.13.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-542g-h47m-68v8](https://github.com/advisories/GHSA-542g-h47m-68v8) | `>=1.13.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-j8rh-479h-cp32](https://github.com/advisories/GHSA-j8rh-479h-cp32) | `>=1.0.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-4hqw-qxg8-jxx2](https://github.com/advisories/GHSA-4hqw-qxg8-jxx2) | `>=1.12.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-m8m8-qj5v-23w3](https://github.com/advisories/GHSA-m8m8-qj5v-23w3) | `>=1.15.2 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-44g4-m2mj-wpvx](https://github.com/advisories/GHSA-44g4-m2mj-wpvx) | `>=1.15.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-r4gj-5m52-g5wh](https://github.com/advisories/GHSA-r4gj-5m52-g5wh) | `>=1.17.0 <1.20.0` | Direct | Yes (in range) |
| `axios` | prod | high | [GHSA-6746-99mh-37fc](https://github.com/advisories/GHSA-6746-99mh-37fc) | `>=1.7.6 <1.21.0` | Direct | Yes (in range) |
| `axios` | prod | moderate | [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r) | `>=1.0.0 <1.22.0` | Direct | Yes (in range) |
| `baseline-browser-mapping` | dev | moderate | [GHSA-w5vr-8v7q-w6rv](https://github.com/advisories/GHSA-w5vr-8v7q-w6rv) | `>=2.0.0 <2.11.0` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) | `>=2.0.0 <2.1.2` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) | `<1.1.16` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) | `<1.1.17` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) | `>=2.0.0 <2.1.3` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) | `>=2.0.0 <2.1.4` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) | `<1.1.18` | Transitive | Yes (in range) |
| `brace-expansion` | dev | moderate | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | `<1.1.21` | Transitive | Yes (in range) |
| `brace-expansion` | dev | moderate | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | `>=2.0.0 <2.1.7` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | `<1.1.20` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | `>=2.0.0 <2.1.6` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | `<1.1.19` | Transitive | Yes (in range) |
| `brace-expansion` | dev | high | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | `>=2.0.0 <2.1.5` | Transitive | Yes (in range) |
| `browserslist` | dev | high | [GHSA-c83g-rgw3-j3cx](https://github.com/advisories/GHSA-c83g-rgw3-j3cx) | `<=4.28.6` | Transitive | Yes (in range) |
| `browserslist` | dev | high | [GHSA-73wf-gq98-2v4g](https://github.com/advisories/GHSA-73wf-gq98-2v4g) | `<=4.28.6` | Transitive | Yes (in range) |
| `cross-spawn` | dev | critical | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | `>=7.0.0 <7.1.0` | Transitive | Yes (in range) |
| `cross-spawn` | dev | high | [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | `>=7.0.4 <7.1.0` | Transitive | Yes (in range) |
| `cross-spawn` | dev | high | [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) | `>=7.0.0 <7.1.1` | Transitive | Yes (in range) |
| `eslint-config-next` | dev | high | via dependency `@next/eslint-plugin-next` | `14.0.5-canary.0 - 15.0.0-rc.1` | Direct | `eslint-config-next@16.5.3` (major) |
| `follow-redirects` | prod | high | [GHSA-q3jh-wrc6-jgq8](https://github.com/advisories/GHSA-q3jh-wrc6-jgq8) | `>=1.16.0 <1.16.1` | Transitive | Yes (in range) |
| `follow-redirects` | prod | high | [GHSA-8r9p-f939-6h3c](https://github.com/advisories/GHSA-8r9p-f939-6h3c) | `>=1.16.0 <1.16.1` | Transitive | Yes (in range) |
| `follow-redirects` | prod | high | [GHSA-mrwp-f3q8-3g9p](https://github.com/advisories/GHSA-mrwp-f3q8-3g9p) | `>=1.16.0 <=1.16.1` | Transitive | Yes (in range) |
| `glob` | dev | high | [GHSA-5j98-mcp5-4vw2](https://github.com/advisories/GHSA-5j98-mcp5-4vw2) | `>=10.2.0 <10.5.0` | Transitive | `eslint-config-next@16.5.3` (major) |
| `glob` | dev | moderate | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | `>=9.0.0 <13.0.7` | Transitive | `eslint-config-next@16.5.3` (major) |
| `glob` | dev | low | [GHSA-w4g8-mp59-hhc3](https://github.com/advisories/GHSA-w4g8-mp59-hhc3) | `>=9.2.0 <15.0.14` | Transitive | `eslint-config-next@16.5.3` (major) |
| `js-yaml` | dev | high | [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m) | `>=4.0.0 <4.3.0` | Transitive | Yes (in range) |
| `js-yaml` | dev | high | [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) | `>=4.0.0 <4.3.1` | Transitive | Yes (in range) |
| `js-yaml` | dev | high | [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) | `>=4.0.0 <4.3.2` | Transitive | Yes (in range) |
| `js-yaml` | dev | high | [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j) | `>=4.0.0 <4.3.3` | Transitive | Yes (in range) |
| `minimatch` | dev | moderate | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `>=7.0.0 <11.0.1` | Transitive | `eslint-config-next@16.5.3` (major) |
| `minimatch` | dev | moderate | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | `>=7.4.0 <=11.0.7` | Transitive | `eslint-config-next@16.5.3` (major) |
| `nanoid` | prod | high | [GHSA-28wg-ghj8-5hjv](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) | `<3.3.16` | Transitive | Yes (in range) |
| `nanoid` | prod | high | [GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8) | `<3.3.18` | Transitive | Yes (in range) |
| `next` | prod | moderate | [GHSA-7m27-7ghc-44w9](https://github.com/advisories/GHSA-7m27-7ghc-44w9) | `>=14.0.0 <14.2.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | low | [GHSA-3h52-269p-cp9r](https://github.com/advisories/GHSA-3h52-269p-cp9r) | `>=13.0 <14.2.30` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-g5qg-72qw-gw5v](https://github.com/advisories/GHSA-g5qg-72qw-gw5v) | `>=0.9.9 <14.2.31` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-4342-x723-ch2f](https://github.com/advisories/GHSA-4342-x723-ch2f) | `>=0.9.9 <14.2.32` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-xv57-4mr9-wg8v](https://github.com/advisories/GHSA-xv57-4mr9-wg8v) | `>=0.9.9 <14.2.31` | Direct | `next@16.5.3` (major) |
| `next` | prod | low | [GHSA-qpjv-v59x-3qc4](https://github.com/advisories/GHSA-qpjv-v59x-3qc4) | `>=0.9.9 <14.2.24` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-mwv6-3258-q52c](https://github.com/advisories/GHSA-mwv6-3258-q52c) | `>=13.3.0 <14.2.34` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-5j59-xgg2-r9c4](https://github.com/advisories/GHSA-5j59-xgg2-r9c4) | `>=13.3.1-canary.0 <14.2.35` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-9g9p-9gw9-jx7f](https://github.com/advisories/GHSA-9g9p-9gw9-jx7f) | `>=10.0.0 <15.5.10` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-h25m-26qc-wcjf](https://github.com/advisories/GHSA-h25m-26qc-wcjf) | `>=13.0.0 <15.0.8` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-ggv3-7p47-pfv8](https://github.com/advisories/GHSA-ggv3-7p47-pfv8) | `>=9.5.0 <15.5.13` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-3x4c-7xq6-9pq8](https://github.com/advisories/GHSA-3x4c-7xq6-9pq8) | `>=10.0.0 <15.5.14` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-q4gf-8mx6-v5v3](https://github.com/advisories/GHSA-q4gf-8mx6-v5v3) | `>=13.0.0 <15.5.15` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-8h8q-6873-q5fj](https://github.com/advisories/GHSA-8h8q-6873-q5fj) | `>=13.0.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | low | [GHSA-3g8h-86w9-wvmq](https://github.com/advisories/GHSA-3g8h-86w9-wvmq) | `>=12.2.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-ffhc-5mcf-pf4q](https://github.com/advisories/GHSA-ffhc-5mcf-pf4q) | `>=13.4.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | low | [GHSA-vfv6-92ff-j949](https://github.com/advisories/GHSA-vfv6-92ff-j949) | `>=13.4.6 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-gx5p-jg67-6x7h](https://github.com/advisories/GHSA-gx5p-jg67-6x7h) | `>=13.0.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-h64f-5h5j-jqjh](https://github.com/advisories/GHSA-h64f-5h5j-jqjh) | `>=10.0.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-c4j6-fc7j-m34r](https://github.com/advisories/GHSA-c4j6-fc7j-m34r) | `>=13.4.13 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-wfc6-r584-vfw7](https://github.com/advisories/GHSA-wfc6-r584-vfw7) | `>=14.2.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-36qx-fr4f-26g5](https://github.com/advisories/GHSA-36qx-fr4f-26g5) | `>=12.2.0 <15.5.16` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-m99w-x7hq-7vfj](https://github.com/advisories/GHSA-m99w-x7hq-7vfj) | `>=13.0.0 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-89xv-2m56-2m9x](https://github.com/advisories/GHSA-89xv-2m56-2m9x) | `>=14.1.1 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-68g3-v927-f742](https://github.com/advisories/GHSA-68g3-v927-f742) | `>=13.0.0 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-4633-3j49-mh5q](https://github.com/advisories/GHSA-4633-3j49-mh5q) | `>=13.0.0 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-4c39-4ccg-62r3](https://github.com/advisories/GHSA-4c39-4ccg-62r3) | `>=13.0.0 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-p9j2-gv94-2wf4](https://github.com/advisories/GHSA-p9j2-gv94-2wf4) | `>=12.0.0 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-955p-x3mx-jcvp](https://github.com/advisories/GHSA-955p-x3mx-jcvp) | `>=13.0.0 <15.5.21` | Direct | `next@16.5.3` (major) |
| `next` | prod | critical | [GHSA-p293-qw3h-jr36](https://github.com/advisories/GHSA-p293-qw3h-jr36) | `>=13.4.0 <15.5.24` | Direct | `next@16.5.3` (major) |
| `next` | prod | critical | [GHSA-2xp9-vwfh-vxw4](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4) | `>=10.0.0 <15.5.24` | Direct | `next@16.5.3` (major) |
| `next` | prod | critical | [GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) | `>=10.0.0 <=15.5.27` | Direct | `next@16.5.3` (major) |
| `next` | prod | high | [GHSA-p3m5-59mp-jv5r](https://github.com/advisories/GHSA-p3m5-59mp-jv5r) | `>=13.0.0 <=15.5.27` | Direct | `next@16.5.3` (major) |
| `next` | prod | moderate | [GHSA-pc58-hwjq-p385](https://github.com/advisories/GHSA-pc58-hwjq-p385) | `<=15.5.28` | Direct | `next@16.5.3` (major) |
| `next` | prod | critical | [GHSA-f82v-jwr5-mffw](https://github.com/advisories/GHSA-f82v-jwr5-mffw) | `>=14.0.0 <14.2.25` | Direct | `next@16.5.3` (major) |
| `postcss` | prod | moderate | [GHSA-qx2v-qp2m-jg93](https://github.com/advisories/GHSA-qx2v-qp2m-jg93) | `<8.5.10` | Direct | `next@16.5.3` (major) |
| `postcss` | prod | high | [GHSA-6g55-p6wh-862q](https://github.com/advisories/GHSA-6g55-p6wh-862q) | `<=8.5.11` | Direct | `next@16.5.3` (major) |
| `postcss` | prod | moderate | [GHSA-fxqj-rqcc-2cmp](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) | `<=8.5.22` | Direct | `next@16.5.3` (major) |
| `postcss` | prod | high | [GHSA-r28c-9q8g-f849](https://github.com/advisories/GHSA-r28c-9q8g-f849) | `<=8.5.17` | Direct | `next@16.5.3` (major) |
| `postcss-selector-parser` | dev | moderate | [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf) | `<6.1.5` | Transitive | Yes (in range) |
| `postcss-selector-parser` | dev | moderate | [GHSA-67xj-gfww-g738](https://github.com/advisories/GHSA-67xj-gfww-g738) | `>=4.0.0-rc.0 <6.1.6` | Transitive | Yes (in range) |
| `source-map-js` | prod | high | [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) | `>=1.0.0 <1.2.2` | Transitive | Yes (in range) |
| `zod` | prod | high | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | `<4.6.6` | Direct | `zod@4.6.7` (major) |

## Frontend frozen backlog (owner approval required, D-18)

Refreshing the admin-web tree (next/axios/postcss and its dev tooling) is a separate owner-approved frontend task. It must keep the frozen visual baseline, rebuild the static export, and verify the API contract together with the backend (D-22). No file under `apps/admin-web` was changed in R1.

## Audit cadence recommendation

- Run `npm audit --json` and `npm audit --omit=dev --json` monthly and before every release; record the counts and triage new advisories in this document.
- Add an automated dependency-update/audit job in CI (Dependabot/Renovate or a scheduled `npm audit` gate) as part of R5 production readiness.
- Keep the API dependency updates isolated per package with the full test suite, typecheck, lint, build, and Python tests before merging.
- Revisit `zod` 4 and the frontend tree refresh together in a coordinated change with owner approval.
