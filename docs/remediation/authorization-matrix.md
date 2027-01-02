# Authorization and tenant isolation matrix (R1.3)

Status: implemented on the R1 remediation branch. This document describes the API as enforced in R1, not the full D-03 role matrix. D-03 roles (Bendahara, Ketua RT, Tutup Buku, multi-role) remain R3 work; until then every operational write is Admin-only and read routes are open to any authenticated member of the RT.

## Rules

1. **Deny by default.** Only the public allowlist below is reachable without a valid JWT. Every other path under `/api/v1` passes through `requireAuth` before any router or handler runs: an unknown path without a token answers 401, and with a valid token answers 404. Unknown paths outside `/api/v1` answer 404. New routes must be added to this matrix and to the route-inventory test in `apps/api-server/tests/authz.test.ts`; the test fails when the registered route set differs from the documented policy.
2. **Authentication.** `requireAuth` accepts only `Authorization: Bearer <token>` signed with `HS256`, requires the `userId`, `username`, `role`, `sessionVersion`, `exp`, and `iat` claims, loads the user from the database on every request, and rejects a missing user or a `sessionVersion` mismatch with 401. The `role` and `rtId` used for authorization come from the database row, never from the token claims, URL, body, or query.
3. **Authorization.** Every write route (POST, PUT, PATCH, DELETE) outside the public allowlist has `requireAdmin` as its first handler, so non-admin roles and unknown role strings receive 403 without reaching validation or data access. `POST /api/v1/account/email` is the only authenticated write route that is self-service rather than admin-only. The route-inventory test fails if a write route lacks `requireAdmin` before its handler.
4. **Tenant isolation.** Every data service takes `rtId` as its first argument, and `rtId` comes only from the authenticated database user (`req.user.rtId`). Body, query, and path values never select or override the RT. Every lookup or mutation by resource id filters by `{ id, rtId }`; an id owned by another RT returns the same 404 as a nonexistent id and performs no mutation. Lists, records, dashboard aggregates, and periods are filtered by `rtId`.
5. **Error semantics.** Unauthenticated → 401. Authenticated but not admin on an admin route → 403. Cross-RT or nonexistent resource id → 404. Validation failure → 400. Error envelopes keep the shape `{ ok: false, error }` (with optional `details`).
6. **Self-service.** An authenticated user may read their own RT profile (`GET /api/v1/rt`) and request an email change for their own account (`POST /api/v1/account/email`, current password required). Self-service requests cannot target another user or RT.
7. **R1 scope.** There are no non-admin operational accounts in R1; all users have the `admin` role by default. The D-03 matrix (Admin, Bendahara, Ketua RT with per-action permissions) is R3 and is not implemented here. R1 adds the admin guard and the route-inventory guard so future role work cannot silently expose write routes.

## Public routes (no JWT)

| Method | Path | Policy | RT scope | Notes |
|---|---|---|---|---|
| GET | `/health` | Public | none | Database readiness only; 503 with a generic message when unavailable. |
| GET | `/api/v1/auth/registration` | Public | none | Returns `{ open }` from `REGISTRATION_OPEN` (default `false`). |
| POST | `/api/v1/auth/login` | Public | none | Rate-limited per IP (10 failed attempts / 15 min) and per normalized account identifier (20 failed attempts / 15 min). Successful logins do not count. |
| POST | `/api/v1/auth/register` | Public, `REGISTRATION_OPEN=true` only | creates a new RT | 403 when registration is closed. Per-IP mail limiter and per-recipient mail throttle. Re-registering an existing email keeps stored data and returns the same 202 response. |
| POST | `/api/v1/auth/forgot-password` | Public | resolves account by email | Per-IP mail limiter and per-recipient mail throttle; uniform 202 whether or not the email exists. In production without SMTP it returns 503 before creating or changing any token. |
| POST | `/api/v1/auth/password-link` | Public | token-scoped | Inspects a password or email-change token without consuming it. Rate-limited per IP. |
| POST | `/api/v1/auth/set-password` | Public | token-scoped | Consumes a valid, unexpired, single-use token and sets the password (and, for an email-change token, the verified new email) in one transaction. Rate-limited per IP. |

## Authenticated routes (any valid JWT, own RT only)

| Method | Path | Policy | RT scope | Notes |
|---|---|---|---|---|
| GET | `/api/v1/households` | Authenticated | own RT | Lists households of the caller RT. |
| GET | `/api/v1/households/:id` | Authenticated | own RT | 404 for another RT or missing id. |
| GET | `/api/v1/billing/records` | Authenticated | own RT | Optional `period` query (2000–2100). |
| GET | `/api/v1/dashboard` | Authenticated | own RT | Requires `period` query (2000–2100). |
| GET | `/api/v1/dashboard/periods` | Authenticated | own RT | Distinct periods that have records in the caller RT. |
| GET | `/api/v1/bill-types` | Authenticated | own RT | Lists bill types of the caller RT. |
| GET | `/api/v1/rt` | Authenticated (self-service) | own RT | Returns the caller's RT profile and username. |
| POST | `/api/v1/account/email` | Authenticated (self-service) | own account | Current password required. Per-IP mail limiter and per-recipient mail throttle; uniform 202. In production without SMTP it returns 503 before creating a token or notifying the old address. |

## Admin routes (`requireAdmin` first, own RT only)

| Method | Path | Policy | RT scope | Notes |
|---|---|---|---|---|
| POST | `/api/v1/households` | Admin | own RT | `rtId` in body is ignored. |
| PUT | `/api/v1/households/:id` | Admin | own RT | 404 for another RT; no mutation. |
| DELETE | `/api/v1/households/:id` | Admin | own RT | 409 when the household has bill records (FK restrict). |
| POST | `/api/v1/billing/initialize` | Admin | own RT | Creates period bills for the caller RT only; 409 when the period already has records in that RT. |
| DELETE | `/api/v1/billing/reset/:period` | Admin | own RT | Deletes only the caller RT's unpaid records for the period. |
| PUT | `/api/v1/billing/meter/:id` | Admin | own RT | 404 for another RT; 409 when the bill is already Paid. |
| PUT | `/api/v1/billing/pay/:id` | Admin | own RT | 404 for another RT; idempotent for an already Paid bill of the caller RT. |
| POST | `/api/v1/bill-types` | Admin | own RT | 409 on duplicate name within the RT. |
| PUT | `/api/v1/bill-types/:id` | Admin | own RT | 404 for another RT. |
| PUT | `/api/v1/rt` | Admin | own RT | Renames only the caller's RT. |

## Service audit (R1.3)

Every service was reviewed for tenant scoping:

- `household.service.ts`: list/get/create/update/delete all bind `rtId` from the caller; create data uses the caller `rtId` and strips unknown body keys via Zod.
- `bill-type.service.ts`: list filters by `rtId`; create writes the caller `rtId`; update uses the composite `{ id, rtId }` filter.
- `billing.service.ts`: initialize, reset, meter update, mark-paid, and records all filter by `rtId`; the raw meter read in `markPaid` includes both `id` and `rtId`.
- `dashboard.service.ts`: KPI aggregation and available periods filter by `rtId`.
- `rt.service.ts`: profile read and rename constrain the user and RT to the caller `rtId`.
- `account.service.ts` / `auth.service.ts`: account and token operations are keyed by the authenticated `userId` or by a hashed single-use token; email identity lookups are global because `User.username` is globally unique.
- No RT-scoping gap was found; no service behavior was changed in R1.3.

Tests: `apps/api-server/tests/authz.test.ts` (role matrix, route inventory matching this document, admin guard ordering, deny-by-default unknown paths) and `apps/api-server/tests/isolation.test.ts` (cross-RT reads and writes return the same 404 as nonexistent ids with no mutation; lists, records, dashboard, periods, reset, and RT rename stay isolated).
