# Technical Overview — RT-Billing Admin Dashboard

## 1. Core Components

### 1.1 Frontend SPA (`apps/admin-web`)

| Module | Responsibility |
|--------|---------------|
| `src/app/` | Next.js App Router pages — Dashboard, Login, Households |
| `src/components/` | Reusable UI atoms (Badge, Button, Modal) and domain components (KPIGrid, TransactionTable, MeterEditor, HouseholdTable, Navbar) |
| `src/context/useAuthStore.ts` | Zustand store — JWT token persistence, auth state, logout action |
| `src/lib/axios.ts` | Axios instance with request interceptor injecting `Authorization: Bearer <token>` |
| `src/lib/queryClient.ts` | TanStack Query v5 client — stale time, retry config, global error handling |
| `src/hooks/` | Custom React Query hooks (`useDashboard`, `useBilling`, `useHouseholds`) encapsulating API calls + cache invalidation |
| `src/styles/globals.css` | Tailwind directives + Clean SaaS design tokens |

**Design pattern:** Feature-based colocation. Each page imports domain-specific hooks and components. State split: Zustand (client auth) vs TanStack Query (server cache).

### 1.2 Backend REST API (`apps/api-server`)

| Module | Responsibility |
|--------|---------------|
| `src/index.ts` / `src/app.ts` | Listener entrypoint / reusable Express factory with middleware, routes and DB readiness |
| `src/config/env.ts` | Zod-validated environment variables (`DATABASE_URL`, `JWT_SECRET`, `PORT`) |
| `src/middleware/auth.ts` | JWT verification guard — extracts Bearer token, verifies with `jsonwebtoken`, attaches decoded payload to `req.user` |
| `src/middleware/validate.ts` | Generic Zod schema validation middleware — validates `req.body`, `req.params`, `req.query` |
| `src/routes/` | Express Router definitions per domain (auth, billing, households, dashboard) |
| `src/services/` | Business logic layer — stateless functions consuming Prisma Client, returning typed results |
| `src/types/index.ts` | Shared TypeScript interfaces for request/response payloads |
| `prisma/schema.prisma` | Declarative database schema — 4 models (User, Household, BillType, BillRecord) |
| `prisma/seed.ts` | Explicit non-production synthetic demo seed; never overwrites existing records |

**Design pattern:** Service layer pattern. Routes handle HTTP concerns (parsing, status codes). Services handle domain logic (calculations, validations). Prisma Client is the sole data access mechanism.

### 1.3 Database Layer (SQLite)

Prisma 5.22.0 and both tracked migrations target SQLite. PostgreSQL/Coolify remains a future direction requiring a separately authorized conversion and deployment. Run one API instance with a persistent local volume; SQLite serializes writers. Billing mutations obtain the writer lock before eligibility reads and commit atomically. See [ARCHITECTURE.md](ARCHITECTURE.md) for the decision and trade-offs.

4 tables with relational integrity:

| Table | Key Constraints |
|-------|----------------|
| `User` | `username` unique |
| `Household` | `houseNumber` unique, `status` string union (Active/Vacant) |
| `BillType` | `name` unique, `chargeType` string union (Flat/Variable) |
| `BillRecord` | Composite unique `[householdId, billTypeId, periodMonth]`, composite index `[householdId, periodMonth, paymentStat]`, FK `onDelete: Restrict`, frozen tariff/type snapshots |

---

## 2. Component Interactions

### 2.1 Data Flow

```
Browser (Next.js SPA)
  │
  ├─ Zustand: JWT session hydrated from localStorage
  ├─ Axios interceptor: attaches Bearer token to every request
  ├─ TanStack Query: manages server state cache
  │
  ▼ HTTPS / JSON
Express API (port 3001)
  │
  ├─ CORS middleware: allows admin-web origin
  ├─ Auth middleware: verifies JWT on all routes except POST /auth/login
  ├─ Zod middleware: validates request payloads
  ├─ Route → Service → Prisma Client
  │
  ▼ Prisma SQLite connector
SQLite (file:/data/rtbilling.db)
  │
  └─ Persistent local volume; single API instance, serialized writes
```

### 2.2 Key API Surface

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/api/v1/auth/login` | Authenticate admin → return JWT |
| `GET/POST/PUT/DELETE` | `/api/v1/households` | Household CRUD |
| `POST` | `/api/v1/billing/initialize` | Batch-create bills for a period |
| `DELETE` | `/api/v1/billing/reset/:period` | Bulk delete unpaid period records |
| `PUT` | `/api/v1/billing/meter/:id` | Update PDAM meter → auto-compute amount |
| `PUT` | `/api/v1/billing/pay/:id` | Mark Paid once; replay returns the original amount/timestamp |
| `GET` | `/api/v1/dashboard?period=YYYY-MM` | Aggregated KPI metrics |
| `GET` / `PUT` | `/api/v1/bill-types` / `/api/v1/bill-types/:id` | Read rates / update tariff and activation for future initialization |

### 2.3 Communication Pattern

- **Auth:** Stateless JWT with 24h default expiry. Zustand persists the session in localStorage; reload hydrates it, logout/401 clears it. The API validates JWT claims on protected requests.
- **Data fetching:** TanStack Query `useQuery` for reads, `useMutation` + `queryClient.invalidateQueries` for writes.
- **Validation:** Dual-layer — client-side form validation + server-side Zod schemas. Server is source of truth.

---

## 3. Deployment Architecture

### 3.1 Containerization

```yaml
# docker-compose.yml — 2 services; root Dockerfile targets
services:
  api-server:  # Node.js 20, port 3001, volume sqlite-data:/data
  admin-web:   # nginx static export, host 3000 -> container 80
```

### 3.2 Build Steps

| Service | Build | Command |
|---------|-------|---------|
| `api-server` | Root Dockerfile target `api` | `npm ci` → Prisma generate → TypeScript build; startup migrate deploy → `node dist/index.js`, never seed |
| `admin-web` | Root Dockerfile target `web` | `npm ci` → `next build` static export → nginx on port 80 |

### 3.3 Environment Variables

| Variable | Service | Purpose |
|----------|---------|---------|
| `DATABASE_URL` | api-server | SQLite file URL; Compose uses `file:/data/rtbilling.db` |
| `JWT_SECRET` | api-server | JWT signing key |
| `PORT` | api-server | Server port (default 3001) |
| `CORS_ORIGIN` | api-server | Browser's web origin, matched to the selected host port |
| `NEXT_PUBLIC_API_URL` | admin-web build | Browser-reachable API origin embedded in static JavaScript |

### 3.4 Target Platform

Docker Compose is the intended deployment unit; Coolify is a future target, not evidence of an active deployment. Podman artifact acceptance exercises the images directly and does not prove Docker Compose execution. Operational setup, backup and compatible artifact rollback are documented in [OPERATIONS.md](OPERATIONS.md).

---

## 4. Runtime Behavior

### 4.1 Application Initialization

**API Server startup sequence:**
1. Container startup applies tracked migrations without seeding, then loads and validates env vars via Zod (`config/env.ts`)
2. Initialize Prisma Client (lazy connection on first query)
3. Mount middleware stack: CORS → JSON parser → Auth guard → Routes
4. Bind to `PORT` (3001)
5. `/health` queries the database and returns 503 when the schema is unavailable

**Frontend startup sequence:**
1. Next.js hydrates root layout (Inter font, QueryClientProvider, auth check)
2. Zustand store initializes (checks for existing JWT)
3. If no valid JWT → redirect to `/login`
4. If valid JWT → render Dashboard, fire TanStack Query fetches

### 4.2 Request Lifecycle (Example: Mark Payment)

1. User clicks "Mark Paid" button on TransactionTable row
2. `useBilling` hook fires `mutation.mutate(billId)`
3. Axios sends `PUT /api/v1/billing/pay/:id` with Bearer token
4. Express auth middleware validates JWT
5. Billing service validates meter/snapshot eligibility and atomically marks Paid with a server timestamp; replay preserves the original values
6. Response 200 returns updated record
7. TanStack Query invalidates `["dashboard"]` and `["billing"]` query keys
8. KPI grid and table re-render with fresh data

### 4.3 Business Workflow: Billing Cycle

1. **Initialize period:** Admin selects strict YYYY-MM → `POST /billing/initialize` → records for Active households × active BillTypes, with tariff/type snapshots. Flat types get immediate totals; PDAM awaits meter entry.
2. **Enter meters:** Admin inputs bounded integral readings → `PUT /billing/meter/:id` → validates `final >= initial`, computes `totalAmount = delta * ratePerUnitSnapshot` with Decimal. Paid records cannot be edited.
3. **Collect payments:** As residents pay, admin clicks "Mark Paid" → `PUT /billing/pay/:id`.
4. **Monitor:** Dashboard refreshes on mutation, showing collection rate, revenue and arrears from Overdue only, with separate Paid/Pending/Overdue counts.
5. **Reset (if needed):** Admin can delete a period's records ONLY if none are marked "Paid" → `DELETE /billing/reset/:period`.

### 4.4 Error Handling

- **API errors:** Express global error handler returns `{ ok: false, error: string, details?: ... }` with an appropriate status and logs sanitized internal failures.
- **Validation errors:** Zod parse failures return 400 with field-level error messages.
- **Auth errors:** Invalid/expired JWT returns 401. Missing token returns 401.
- **Business rule violations:** Duplicate period → 409. Paid records exist on reset → 400. Invalid meter delta → 400.
- **Frontend errors:** QueryStatus distinguishes loading, request failure, empty source and filter-empty states. Mutation errors retain inputs and provide retry/recovery without resubmitting uncertain payments. React Error Boundary wraps page-level crashes.
