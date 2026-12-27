# System Architecture Document

## 1. Executive Technical Overview
This document delineates the architectural topology, data flow mechanics, technology stack selection, and structural patterns governing the RT-Billing Admin Dashboard platform. The system is designed under a decoupled single-page application (SPA) model interacting with a multi-tenant RESTful API that isolates every RT's data by `rtId`, optimized for rapid transactional mutation, low-latency rendering of tabular datasets, and extreme interface clarity. JWT sessions are verified against the database on every request (`sessionVersion` and `rtId`), so authentication is no longer fully stateless.

---

## 2. Technology Stack Selection

### 2.1 Frontend Tier (Client Application)
- **Framework:** React.js (via Next.js in SPA/Client-side Rendering mode) to facilitate component lifecycle predictability and fast visual updates.
- **Styling Architecture:** Tailwind CSS utilizing an uncompromised Utility-First CSS paradigm and strict structural design tokens.
- **State Management:** React Context API or Zustand for local asynchronous ledger filtering and query persistence.
- **Data Fetching:** Axios or TanStack Query (React Query) featuring automatic cache invalidation on ledger mutation.

### 2.2 Backend Tier (Application Server)
- **Runtime Environment:** Node.js (v20+ LTS).
- **Framework:** Express.js or NestJS configured for strictly decoupled RESTful JSON operations.
- **Database Access Layer:** Prisma ORM or TypeORM to provide type-safe programmatic schema manipulation and connection pooling.
- **Multi-RT model:** One SQLite database holds many RTs. `Rt` owns `User`, `Household`, `BillType`, and `BillRecord` rows through a required `rtId`; uniqueness is per RT (`[rtId, houseNumber]`, `[rtId, name]`), and `BillRecord` references household and bill type through composite `(id, rtId)` foreign keys so the database rejects mixed-RT bills. Every data service takes `rtId` as its first parameter and is covered by isolation tests. Public self-registration creates an RT, its first user, and three inactive zero-rate starter bill types in one transaction. `PasswordToken` stores hashed one-time links for first password, password reset, and verified email change.

### 2.3 Database Tier (Persistence)
- **Engine:** SQLite, via Prisma 5.22.0. Current schema and migration history use SQLite; PostgreSQL 15 remains a future migration direction.
- **Decision (DAN-40, 2026-12-11):** retain SQLite for development and acceptance rather than applying PostgreSQL URLs to an incompatible schema. This preserves the existing data model and permits reproducible synthetic recovery. The trade-off is one writer at a time and a local volume, rather than multi-node writes; billing transactions lock before eligibility reads and return controlled contention errors. Revisit before multiple API replicas, network storage or sustained write contention. A PostgreSQL transition requires data conversion, migration history, precision and concurrency validation, backup/recovery and explicit authorization.
- **Financial preservation:** initialization snapshots tariff and charge type. Paid amounts/meters/timestamps are immutable; payment replay is idempotent. Legacy snapshot migration preserves totals/status/timestamps but can only infer tariff provenance from the current BillType, not recover missing history. Rates/amounts support 0..999999999.99 with at most two decimal digits, meters 0..2147483647, and numeric KPI totals up to 9999999999999.99. Above-bound inputs fail explicitly; no rounding or data reset. Overdue status is derived at read time: a Pending bill for period YYYY-MM is due through 23:59:59 WIB on the 10th of the next month and becomes Overdue from 00:00 WIB on the 11th (UTC+7); Paid bills never become Overdue, and stored amounts, snapshots and payment history are not rewritten.
- **Multi-RT migration:** `20261225120000_multi_rt` adds `Rt` and `PasswordToken`, adds required `rtId` to the four data tables, and assigns legacy rows to one RT named "RT Pertama" without changing legacy column values. An empty database gets no RT. The previous API version is incompatible with the new schema; rollback restores a pre-migration backup and matching artifacts (see [OPERATIONS.md](OPERATIONS.md)).
- **Runtime:** one API container migrates on startup and stores `file:/data/rtbilling.db` on a named volume; no implicit seed. nginx serves static export on port 80. `NEXT_PUBLIC_API_URL` is a build argument, paired with API `CORS_ORIGIN`. Healthcheck queries the database. See [OPERATIONS.md](OPERATIONS.md) for consistent WAL backup and compatible artifact rollback.

---

## 3. Structural System Topography

```
+-----------------------------------------------------------------------------+
|                                CLIENT TIER                                  |
|   Next.js SPA Engine | Zustand Cache State | Tailwind Token Layouts         |
+-------------------------------------+---------------------------------------+
                                      |
                                      | HTTPS / JSON Payload
                                      v
+-----------------------------------------------------------------------------+
|                           API GATEWAY / ROUTER LAYER                        |
|   Rate Limiter CORS Security Headers | Reverse Proxy (Nginx Architecture)   |
+-------------------------------------+---------------------------------------+
                                      |
                                      | Internal Routing
                                      v
+-----------------------------------------------------------------------------+
|                             APPLICATION BACKEND                             |
|   Express/NestJS Handlers | Logic Computation Engines | Validation Pipes   |
+-------------------------------------+---------------------------------------+
                                      |
                                      | Type-Safe Connection Pool (Prisma)
                                      v
+-----------------------------------------------------------------------------+
|                              PERSISTENCE LAYER                              |
|   SQLite Engine | Relational Tables | Indexed Date / Household Keys         |
+-----------------------------------------------------------------------------+
```

---

## 4. Key Logical Data Flow Sequences

### 4.1 Periodic Invoice Batch Initialization Flow
Executes the generation of structural financial invoices across all authenticated active household entities.

1. **Trigger:** Administrator issues a `POST` request to `/api/v1/billing/initialize` specifying the targeted `period_month` (e.g., `"2026-06"`).
2. **Validation Block:**
   - Server verifies if invoices for `period_month` already exist to block duplicate mutation.
   - Server queries active households for the authenticated RT: `SELECT id FROM households WHERE rtId = :rtId AND status = 'Active'`.
3. **Execution Engine:**
   - Server fetches all available rows from `bill_types` for the same `rtId`.
   - Iterates through the active household matrix.
   - For **Flat-Rate** profiles (Waste, Security): Instantiates `bill_records` with `total_amount = rate_per_unit`.
   - For **Variable-Rate** profiles (PDAM): Instantiates `bill_records` with zero values, awaiting manual meter input variables.
4. **Response:** Dispatches HTTP Status `201 Created` with a structural synchronization metadata summary payload.

### 4.2 Utility Metric Update and Automatic Cost Compute Sequence
Governs the entry of variable monthly water consumption numbers.

```
Admin Client                Backend API Engine                  SQLite DB
    |                               |                             |
    |--- 1. PUT Meter Data -------->|                             |
    |    (initial, final values)    |                             |
    |                               |--- 2. Validate Delta ------>|
    |                               |      (final >= initial)     |
    |                               |                             |
    |                               |--- 3. Calculate Fee ------->|
    |                               |      (Delta * Rate)         |
    |                               |                             |
    |                               |<-- 4. Persist Record -------|
    |<-- 5. HTTP 200 OK ------------|                             |
```

---

## 5. Directory & Package Module Architecture

The codebase adheres to a highly predictable modular separation structure to maximize maintenance isolation.

```
rt-billing-monorepo/
├── apps/
│   ├── admin-web/ (Frontend SPA)
│   │   ├── src/
│   │   │   ├── components/     # UI Design Atoms, Tables, Fields
│   │   │   ├── hooks/          # Async Data Mutations (TanStack Query)
│   │   │   ├── context/        # Global Layout State Controls
│   │   │   └── pages/          # Layout Routing Blocks
│   │   └── tailwind.config.js  # Token definitions for Clean SaaS aesthetic
│   │
│   └── api-server/ (Backend REST)
│       ├── src/
│       │   ├── routes/         # auth, account, rt, bill-types, billing, households, dashboard
│       │   ├── services/       # rtId-first business logic (account, rt, billing, ...)
│       │   ├── lib/            # mailer, identity, rate limits, Prisma client
│       │   ├── middleware/     # JWT + DB sessionVersion auth, Zod validation
│       │   └── prisma/         # Declarative DB Schema definitions
└── README.md
```

---

## 6. Security Architecture & Structural Constraints

- **Input Inbound Filtering:** Strict type schema enforcement utilizing validation libraries (`Zod` or `class-validator`). Rejects unexpected payload keys.
- **State Mutation Constraints:** Destructive or critical write mutations (`POST`, `PUT`, `DELETE`) require structured authorization handling to eliminate cross-tenant data leaks.
- **Multi-RT authorization:** `requireAuth` verifies the HS256 JWT, then loads the user and `rtId` from the database on every request and rejects a missing user or mismatched `sessionVersion`. `rtId` is never read from URL, body, or query. Every data service takes `rtId` first; IDs belonging to another RT return 404, identical to a missing ID. Changing a password or email increments `sessionVersion`, ending all older sessions; every user must log in once after the multi-RT upgrade.
- **Account and email security:** Passwords are 12 characters to 72 UTF-8 bytes, hashed with bcrypt at 12 rounds. Password and email-change links are random 32-byte tokens stored only as SHA-256 hashes, single-use, and expire after 24 hours for first-password/email-change links or 1 hour for active-account reset links. Register and forgot-password return the same response so email existence is not disclosed. Login, registration, mail, and password endpoints are rate-limited per IP (`TRUST_PROXY` configures proxy hops). In production, open registration requires SMTP, `MAIL_FROM`, and an `https://` `WEB_URL`; outside production without SMTP, mail text is printed to the API console.
- **Relational Integrity Guarantees:** Database foreign-key constraints cascading are deactivated on core analytical ledger records (`bill_records`) to preserve historical accounting audits if metadata entities change. Composite `(id, rtId)` foreign keys prevent a bill from mixing two RTs.

---

## 7. Performance & High-Efficiency Tuning Strategies

- **Index Optimization Matrix:** Explicit database indexes are assigned to composite tracking parameters: `CREATE INDEX idx_billing_lookup ON bill_records (household_id, period_month, payment_stat);`
- **Client Render Stability:** Paginated query fetching or virtualized list techniques (`react-virtual`) implemented for rows extending beyond a 100-record threshold to maintain constant frame-rate stability.
