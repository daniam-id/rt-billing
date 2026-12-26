# Multi-RT dan Pendaftaran Mandiri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pengurus RT bisa mendaftar sendiri dan mengelola RT-nya, tanpa bisa menyentuh data RT lain.

**Architecture:** Satu database SQLite. Setiap baris milik RT membawa `rtId`, dan foreign key gabungan mencegah tagihan mencampur dua RT. `requireAuth` membaca `rtId` dari database, lalu route meneruskannya ke service sebagai parameter pertama. Satu tabel token email melayani buat password, lupa password, dan ganti email.

**Tech Stack:** Express 4, Prisma 5.22 (SQLite), Zod, bcryptjs, jsonwebtoken, Next.js 14 static export, TanStack Query, Playwright. Dependensi baru di API: `nodemailer@^8`, `express-rate-limit@^8`, dan `@types/nodemailer@^8` (dev).

**Spec:** `docs/superpowers/specs/2026-12-25-multi-rt-registration-design.md`

## Global Constraints

- Semua pekerjaan di branch `feat/multi-rt-registration`. Jangan push, merge, atau deploy tanpa izin pemilik.
- `PROGRESS.md` diperbarui sebelum setiap commit. Commit memakai Conventional Commits, maksimal 72 karakter, dan trailer `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Jangan commit `.archify/`, `apps/admin-web/tsconfig.tsbuildinfo`, `.env`, atau file database.
- `rtId` tidak pernah dibaca dari URL, body, atau query. ID milik RT lain dijawab 404.
- Token dan password tidak pernah masuk log. Pengecualian: di luar produksi tanpa SMTP, link ditampilkan di konsol.
- `REGISTRATION_OPEN` bawaannya `false`.
- Password minimal 12 karakter dan maksimal 72 byte UTF-8, bcrypt 12 putaran.
- Umur link: 24 jam untuk akun tanpa password dan ganti email, 1 jam untuk lupa password akun aktif.
- Halaman, panel, dan pesan API baru berbahasa Indonesia. Layar lama tetap bahasa Inggris.
- UI: Tailwind saja, tanpa ungu, tanpa shadow, pakai `Button`, `Input`, `Select` dari `components/ui`.
- Envelope API tetap `{ok:true,data}` dan `{ok:false,error,details?}`.
- Tes frontend dan `next build` memakai `.next` yang sama, jadi jangan dijalankan bersamaan.

## Review Focus

1. Link email dibuka dua kali atau dibuka pemindai email: membuka halaman tidak menghabiskan link. Hanya kirim password yang menghabiskannya. (Task 4, 6)
2. Link dibuka di browser yang masih login ke akun lain: sesi lama dibersihkan setelah password dibuat, lalu pengguna masuk ke `/login`. (Task 6)
3. Email diketik dengan huruf besar atau spasi saat daftar, login, dan lupa password: tetap akun yang sama. (Task 3, 4)
4. Tombol Daftar diklik dua kali atau dua permintaan bersamaan: hanya satu RT dan satu akun terbentuk, dan keduanya mendapat jawaban yang sama. (Task 4)
5. Tarif awal 0 diaktifkan tanpa diisi: form menolak, supaya tidak tercipta tagihan Rp0. (Task 7)

## Peta file

| File | Tanggung jawab |
|---|---|
| `apps/api-server/prisma/schema.prisma`, `migrations/20261225120000_multi_rt/` | Skema dan perpindahan data lama |
| `src/services/{household,bill-type,billing,dashboard}.service.ts` | Semua query disaring `rtId` |
| `src/middleware/auth.ts` | JWT, `sessionVersion`, `rtId` dari database |
| `src/lib/mailer.ts` (baru) | Kirim email teks |
| `src/services/account.service.ts` (baru) | Daftar, token, password, ganti email |
| `src/services/rt.service.ts`, `src/routes/rt.ts` (baru) | Baca dan ubah nama RT |
| `src/routes/account.ts` (baru) | Endpoint ganti email |
| `admin-web/src/app/{daftar,lupa-password,buat-password}/page.tsx` (baru) | Halaman publik |
| `admin-web/src/app/(app)/pengaturan/page.tsx` (baru) | Pengaturan RT |
| `admin-web/src/components/GettingStarted.tsx` (baru) | Panel tiga langkah |

`src/` tanpa awalan berarti `apps/api-server/src/`.

---

### Task 1: Skema, migrasi, dan pemisahan data per RT

Skema dan service harus berubah bersama, karena `rtId` wajib membuat kode lama tidak lolos typecheck.

**Files:**
- Modify: `apps/api-server/prisma/schema.prisma`, `prisma/seed.ts`, empat service data, empat route data, `src/middleware/auth.ts`, `src/services/auth.service.ts`
- Create: `apps/api-server/prisma/migrations/20261225120000_multi_rt/migration.sql`
- Test: `tests/isolation.test.ts` (baru), `tests/migration.test.ts`, `tests/api.test.ts`, `tests/ledger.test.ts`, `tests/runtime.test.ts`, `tests/worker.ts`

**Interfaces (Produces):**
- `AuthPayload = { userId: string; username: string; role: string; rtId: string }` di `req.user`
- Isi JWT: `{ userId, username, role, sessionVersion }`
- `listHouseholds(rtId)`, `getHousehold(rtId, id)`, `createHousehold(rtId, input)`, `updateHousehold(rtId, id, input)`, `deleteHousehold(rtId, id)`
- `listBillTypes(rtId)`, `updateBillType(rtId, id, input)`
- `initializePeriod(rtId, period)`, `resetPeriod(rtId, period)`, `updateMeter(rtId, id, input)`, `markPaid(rtId, id)`, `listRecords(rtId, period?)`
- `getDashboard(rtId, period)`, `listAvailablePeriods(rtId)`

**Skema:**
- `Rt { id cuid, name, whatsapp?, createdAt, updatedAt }`
- `User`: `rtId`, `passwordHash String?`, `sessionVersion Int @default(0)`
- `PasswordToken { id, userId, purpose, tokenHash @unique, newEmail?, expiresAt, createdAt }`, `@@unique([userId, purpose])`, relasi user `onDelete: Cascade`. `purpose` berisi `"password"` atau `"email"`.
- `Household`: `@@unique([rtId, houseNumber])`, `@@unique([id, rtId])`, `@@index([rtId, status])`
- `BillType`: `@@unique([rtId, name])`, `@@unique([id, rtId])`
- `BillRecord`: `rtId`, relasi `[householdId, rtId] -> [id, rtId]` dan `[billTypeId, rtId] -> [id, rtId]`, keduanya `Restrict`, `@@index([rtId, periodMonth])`. Unique lama tetap.

- [ ] **Step 1: Siapkan baseline**

Run: `npm ci && npm -w @rt-billing/api-server run prisma:generate && npm -w @rt-billing/api-server test`
Expected: 28 tes lulus.

- [ ] **Step 2: Tulis tes migrasi yang gagal**

Di `tests/migration.test.ts`, tambah `multi-RT migration assigns legacy rows to one RT without changing values`. Pasang dua migrasi lama, isi 1 user, 2 warga, 1 jenis iuran, 2 tagihan (Paid dan Pending) lewat SQL mentah, lalu pasang semua migrasi. Assertion:

```ts
const rts = await db.rt.findMany();
assert.equal(rts.length, 1);
assert.equal(rts[0].name, 'RT Pertama');
for (const table of ['User', 'Household', 'BillType', 'BillRecord']) {
  assert.deepEqual(await legacyColumns(table), before[table]); // kolom lama saja, ORDER BY id
  const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
    `SELECT count(*) AS n FROM "${table}" WHERE "rtId" IS NOT '${rts[0].id}'`);
  assert.equal(Number(n), 0);
}
assert.deepEqual(await db.$queryRaw`PRAGMA foreign_key_check`, []);
```

Tambah juga `multi-RT migration leaves an empty database without an RT` dengan `assert.equal(await db.rt.count(), 0)`. Tes lama yang mengisi data lewat Prisma Client pada skema lama harus diganti SQL mentah, karena client sekarang mengenal skema baru.

- [ ] **Step 3: Tulis tes isolasi yang gagal**

`tests/isolation.test.ts` membuat RT `rt-1` dan `rt-2`, masing-masing dengan satu akun, warga `A-01`, iuran `Iuran Keamanan` (Flat, 100) dan `PDAM` (Variable, 10), serta periode `2026-12` yang dibuat lewat API. Kedua akun login lewat API. `snapshot('rt-2')` mengembalikan JSON semua baris RT 2.

```ts
test('RT 1 cannot read, change or delete RT 2 by id', async () => {
  const before = await snapshot('rt-2');
  for (const [method, route, body] of [
    ['GET', `/households/${b.house}`],
    ['PUT', `/households/${b.house}`, { headOfFamily: 'Diubah' }],
    ['DELETE', `/households/${b.emptyHouse}`],
    ['PUT', `/bill-types/${b.flat}`, { ratePerUnit: '1' }],
    ['PUT', `/billing/meter/${b.waterBill}`, { initialMeter: 1, finalMeter: 2 }],
    ['PUT', `/billing/pay/${b.flatBill}`],
  ] as const) {
    assert.equal((await as1(route, method, body)).status, 404, `${method} ${route}`);
  }
  assert.equal(await snapshot('rt-2'), before);
});
test('lists, KPI and periods contain only the caller RT', ...);
  // RT 2 punya periode 2027-02 sendiri. RT 1: /households, /bill-types, /billing/records
  // hanya berisi rtId 'rt-1'; /dashboard totalCount 2; /dashboard/periods tanpa '2027-02'.
test('reset in RT 1 keeps RT 2 bills for the same period', ...);
  // DELETE /billing/reset/2026-12 sebagai RT 1: data.deleted 2, snapshot RT 2 sama.
test('rtId in body or query is ignored', ...);
  // POST /households {rtId:'rt-2', houseNumber:'A-09', headOfFamily:'X'}: baris tersimpan rtId 'rt-1'.
test('database rejects a bill mixing two RTs', ...);
  // prisma.billRecord.create rtId 'rt-1' dengan warga rt-1 dan iuran rt-2: rejects code 'P2003'.
test('stale sessionVersion and tokens without it are rejected', ...);
  // Naikkan sessionVersion di DB: token lama 401. Login ulang seketika: 200.
```

- [ ] **Step 4: Jalankan dan pastikan gagal**

Run: `cd apps/api-server && npx tsx --test tests/isolation.test.ts tests/migration.test.ts`
Expected: FAIL karena `prisma.rt` belum ada.

- [ ] **Step 5: Tulis skema dan migrasi**

Ikuti pola `new_<Table>` di migrasi `20261211024000`. Urutannya: matikan foreign key, mulai transaksi, buat `Rt`, isi `Rt` jika perlu, bangun ulang `User`, `Household`, `BillType`, `BillRecord`, buat `PasswordToken`, buat semua index, commit, nyalakan foreign key. Pengisian `Rt`:

```sql
INSERT INTO "Rt" ("id", "name", "createdAt", "updatedAt")
SELECT 'rt-pertama', 'RT Pertama', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "User") OR EXISTS (SELECT 1 FROM "Household") OR EXISTS (SELECT 1 FROM "BillType");
```

Periksa skema dan migrasi cocok dengan `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url file:<db sementara> --exit-code`. Expected: exit 0.

- [ ] **Step 6: Saring semua service**

Setiap query memakai `rtId` di `where` atau `data`. Update dan delete per ID memakai `where: { id, rtId }` sehingga `P2025` menjadi 404. `initializePeriod` menyaring pemeriksaan periode, warga, dan iuran. SQL mentah di `markPaid` tetap berparameter dan hanya berjalan setelah record milik RT itu ditemukan. Route meneruskan `req.user!.rtId`. Zod sudah membuang kunci tak dikenal, jadi jangan sebar `req.body` mentah.

- [ ] **Step 7: Ubah autentikasi**

`requireAuth(req, res, next): Promise<void>` memverifikasi JWT, lalu `prisma.user.findUnique` berdasarkan `userId`. User hilang atau `sessionVersion` beda menghasilkan 401. Error database diteruskan ke `next(error)`, bukan 401. `login` menolak `passwordHash` null dengan pesan yang sama. Untuk user yang tidak ada atau belum punya password, tetap jalankan `bcrypt.compare` terhadap hash palsu cost 12 supaya waktu jawab tidak membocorkan akun. Hanya kredensial salah yang menjadi 401 di route login; error lain diteruskan apa adanya.

- [ ] **Step 8: Sesuaikan seed dan tes lama**

Seed membuat `Rt` ber-ID `demo-rt`, nama `RT Demo`, tanpa menimpa data yang ada, dan upsert memakai kunci gabungan baru. Fixture tes memakai `rtId: 'rt-test'`. `Command` di `worker.ts` tetap; worker memanggil service dengan `'rt-test'`. Jangan mengurangi assertion lama.

- [ ] **Step 9: Jalankan semua pemeriksaan API**

Run: `npm -w @rt-billing/api-server test`, `run typecheck`, `run lint`, `run build`
Expected: semuanya lulus.

- [ ] **Step 10: Commit**

`feat(api): isolate billing data per RT`

---

### Task 2: Tambah jenis iuran

**Files:** Modify `src/services/bill-type.service.ts`, `src/routes/bill-types.ts`; Test `tests/api.test.ts`, `tests/isolation.test.ts`

**Interfaces:**
- Consumes: `rtId` dari Task 1
- Produces: `billTypeCreateSchema`, `createBillType(rtId, input)`, `POST /api/v1/bill-types` (201), `STARTER_BILL_TYPES`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('bill type creation validates and stays unique per RT', async () => {
  const body = { name: ' Kas RT ', chargeType: 'Flat', ratePerUnit: '10000', unit: null };
  const created = await request('/bill-types', 'POST', body);
  assert.equal(created.status, 201);
  const { data } = await json(created, entityResponse);
  assert.equal(data.name, 'Kas RT');
  assert.equal(data.isActive, true);
  assert.equal((await request('/bill-types', 'POST', body)).status, 409);
  for (const bad of [{ name: ' ' }, { name: 'x'.repeat(101) }, { chargeType: 'Lain' }, { ratePerUnit: '-1' }, { ratePerUnit: '0.001' }])
    assert.equal((await request('/bill-types', 'POST', { ...body, name: 'Baru', ...bad })).status, 400);
});
```

Di `isolation.test.ts`: RT 1 dan RT 2 sama-sama bisa membuat `Kas RT`.

- [ ] **Step 2: Jalankan dan pastikan gagal.** Run: `npx tsx --test tests/api.test.ts`. Expected: FAIL, status 404.

- [ ] **Step 3: Implementasi**

Schema `.strict()`: `name` trim 1-100, `chargeType` `Flat|Variable`, `ratePerUnit` sama dengan schema update lalu `money()`, `unit` trim 1-20 atau null, `isActive` bawaan `true`. `STARTER_BILL_TYPES`: `Iuran Keamanan` Flat null, `Iuran Kebersihan` Flat null, `PDAM` Variable `m3`; semua tarif 0 dan `isActive: false`.

- [ ] **Step 4: Jalankan tes API.** Expected: semua lulus.

- [ ] **Step 5: Commit.** `feat(api): let an RT add bill types`

---

### Task 3: Konfigurasi, email, dan normalisasi login

**Files:** Create `src/lib/mailer.ts`, `src/lib/identity.ts`, `tests/config.test.ts`; Modify `src/config/env.ts`, `src/services/auth.service.ts`, `package.json`, `package-lock.json`, `.env.example`, `docker-compose.yml`

**Interfaces (Produces):**
- `env.REGISTRATION_OPEN: boolean`, `env.WEB_URL: string` (bawaan `http://localhost:3000`, tanpa slash akhir), `env.SMTP_URL?: string`, `env.MAIL_FROM?: string`, `env.TRUST_PROXY: number` (bawaan 0)
- `interface Mail { to: string; subject: string; text: string }`
- `sendMail(mail: Mail): void` tidak menunggu dan tidak pernah melempar error
- `setMailTransport(send: (mail: Mail) => Promise<void>): void` untuk tes
- `normalizeEmail(value: string): string` (trim, huruf kecil), `emailSchema` (Zod, hasil ternormalisasi, maksimal 254)

- [ ] **Step 1: Tulis tes yang gagal**

`tests/config.test.ts` menjalankan `src/config/env.ts` lewat proses anak:

```ts
test('production with open registration requires SMTP_URL, MAIL_FROM and an explicit https WEB_URL', ...);
  // masing-masing dihilangkan satu per satu: exit bukan 0; lengkap: exit 0.
test('registration is closed by default and accepts only true or false', ...);
  // tanpa variabel: false; 'yes': exit bukan 0.
```

Di `tests/api.test.ts`: akun `pengurus@contoh.id` bisa login dengan `' Pengurus@Contoh.ID '`, dan akun lama `synthetic-admin` tetap bisa login.

- [ ] **Step 2: Jalankan dan pastikan gagal.** Run: `npx tsx --test tests/config.test.ts tests/api.test.ts`

- [ ] **Step 3: Implementasi**

Pasang dependensi: `npm install -w @rt-billing/api-server nodemailer@^8 express-rate-limit@^8` dan `npm install -D -w @rt-billing/api-server @types/nodemailer@^8`. Email hanya teks. Dengan `SMTP_URL`, pakai nodemailer. Tanpa `SMTP_URL`: di luar produksi tampilkan isi email di konsol; di produksi catat `[mail] not configured` tanpa isi. Kegagalan kirim mencatat nama error saja. Login memakai `normalizeEmail` hanya jika isian mengandung `@`. Teruskan kelima variabel di `docker-compose.yml` dan jelaskan di `.env.example`.

- [ ] **Step 4: Jalankan tes, typecheck, lint API.** Expected: semua lulus.

- [ ] **Step 5: Commit.** `feat(api): add mail delivery and registration config`

---

### Task 4: Pendaftaran, lupa password, dan buat password

**Files:** Create `src/services/account.service.ts`, `src/lib/rate-limits.ts`, `tests/account.test.ts`; Modify `src/routes/auth.ts`, `src/app.ts`

**Interfaces:**
- Consumes: `STARTER_BILL_TYPES` (Task 2), `sendMail`, `emailSchema`, `env` (Task 3)
- Produces:
  - `rtNameSchema`, `passwordSchema`
  - `register(input: { name: string; rtName: string; email: string; whatsapp?: string }): Promise<void>`
  - `requestPasswordLink(email: string): Promise<void>`
  - `issueLink(tx, userId: string, purpose: 'password' | 'email', ttlMs: number, newEmail?: string): Promise<string>` mengembalikan URL
  - `inspectLink(token: string): Promise<{ rtName: string; email: string; purpose: 'password' | 'email' }>`
  - `setPassword(token: string, password: string): Promise<void>`
  - `createApp(options?: { rateLimits?: Partial<RateLimits> })`, `RateLimits = { login: number; mail: number; password: number }`

| Endpoint | Hasil |
|---|---|
| `GET /auth/registration` | `{ open: boolean }` |
| `POST /auth/register` | 202 `{ message }`, atau 403 `Pendaftaran segera dibuka` |
| `POST /auth/forgot-password` | 202 `{ message }` yang selalu sama |
| `POST /auth/password-link` `{ token }` | Hasil `inspectLink`, tidak menghabiskan token |
| `POST /auth/set-password` `{ token, password }` | 204 |

- [ ] **Step 1: Tulis tes yang gagal**

`tests/account.test.ts` memakai `setMailTransport` untuk menampung email, `env.REGISTRATION_OPEN = true`, dan batas request tinggi. `linkFrom(mail)` mengambil token setelah `#token=`.

```ts
test('register creates one RT, an account without password and three inactive zero-rate types', ...);
  // 202; User.passwordHash null; tarif '0', isActive false; login 401; email berisi nama RT dan link.
test('set-password activates login and the link works once', ...);
  // set 204; login ' Ketua@Contoh.ID ' 200; token sama lagi 400; password 11 karakter 400;
  // 73 byte 400 dan token masih berlaku.
test('inspecting a link repeatedly does not consume it', ...);
test('registering again before activation replaces details and the old link', ...);
  // nama RT baru dipakai; tetap 1 Rt dan 3 BillType; token lama 400.
test('registering an active email changes nothing and mails a password link', ...);
test('register and forgot responses are identical for known, pending and unknown emails', ...);
  // status dan body sama; email tak dikenal tidak dikirimi apa pun.
test('link lifetime is 24h without a password and 1h for an active account', ...);
  // periksa expiresAt - createdAt; termasuk forgot-password untuk akun tanpa password.
test('expired links are rejected', ...);              // geser expiresAt ke masa lalu: 400
test('two concurrent registrations create one RT', ...); // Promise.all: 202, 202; Rt 1; User 1
test('password reset ends old sessions and accepts an immediate new login', ...);
test('closed registration rejects register but allows forgot-password', ...); // 403 dan 202
test('mail failure keeps the account and does not leak the token to logs', ...);
test('RT name rejects line breaks, control characters and web links', ...);
  // 'RT 1\nBcc: x', 'RT https://x.id', 'RT www.x.id': 400
test('rate limits answer 429 with the API envelope', ...); // createApp({ rateLimits: { mail: 2 } })
```

- [ ] **Step 2: Jalankan dan pastikan gagal.** Run: `npx tsx --test tests/account.test.ts`

- [ ] **Step 3: Implementasi account service**

- Token 32 byte acak base64url. Database hanya menyimpan SHA-256 hex. URL: `${env.WEB_URL}/buat-password/#token=<token>`.
- `issueLink` meng-upsert berdasarkan `[userId, purpose]`.
- `register` membuat `Rt`, `User` (`username` = email), iuran awal, dan token dalam satu transaksi. `P2002` berarti permintaan lain lebih dulu: ulangi sekali lewat jalur email terdaftar.
- `setPassword` menghitung bcrypt sebelum transaksi. Di dalam transaksi, `deleteMany` token yang cocok dan belum kedaluwarsa harus berjumlah 1; selain itu 400 `Link tidak berlaku atau sudah dipakai`. Lalu simpan hash, naikkan `sessionVersion`, dan hapus semua token akun.
- `rtNameSchema`: trim, 1-100, tanpa karakter kontrol, tanpa `://` atau `www.`. Nama pengurus trim 1-100. WhatsApp opsional, string kosong menjadi tidak diisi, pola `/^\+?[0-9 ()-]{8,20}$/`.

- [ ] **Step 4: Pasang route dan pembatas**

Pembatas dibuat di dalam `createApp` supaya tiap instance tes terpisah. Bawaan per IP: `login` 10 gagal per 15 menit, `mail` 5 per jam (register, lupa password, ganti email), `password` 20 per 15 menit (password-link, set-password). Jawaban 429: `Terlalu banyak percobaan. Coba lagi nanti.` Pasang `app.set('trust proxy', env.TRUST_PROXY)`.

- [ ] **Step 5: Jalankan semua pemeriksaan API.** Expected: semua lulus.

- [ ] **Step 6: Commit.** `feat(api): add self-registration and password recovery`

---

### Task 5: Ubah nama RT dan ganti email

**Files:** Create `src/services/rt.service.ts`, `src/routes/rt.ts`, `src/routes/account.ts`; Modify `src/services/account.service.ts`, `src/app.ts`; Test `tests/account.test.ts`, `tests/isolation.test.ts`

**Interfaces:**
- Consumes: `issueLink`, `rtNameSchema`, `setPassword` (Task 4)
- Produces:
  - `GET /api/v1/rt` -> `{ id, name, username }`; `PUT /api/v1/rt` `{ name }` -> hasil yang sama
  - `POST /api/v1/account/email` `{ newEmail, password }` -> 202 `{ message }`
  - `requestEmailChange(userId: string, newEmail: string, password: string): Promise<void>`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('renaming RT 1 leaves RT 2 unchanged and allows equal names', ...);
test('wrong current password returns 400, sends no mail and keeps the session', ...);
test('email change keeps the old email until the new owner sets a password', ...);
  // Sebelum: login lama 200. Sesudah: email dan password lama 401, JWT lama 401, email baru 200.
test('old address is notified on request and on completion', ...);
test('a used email gets a notice without a link and the same response', ...);
test('email taken before confirmation rejects the link and keeps the old account usable', ...); // 400
test('forgot-password on the old email cancels a pending change after completion', ...);
test('email change link lives 24h', ...);
test('legacy username account can attach an email', ...); // tanpa pemberitahuan ke username
test('requesting the current email returns 400', ...);
```

- [ ] **Step 2: Jalankan dan pastikan gagal.** Run: `npx tsx --test tests/account.test.ts tests/isolation.test.ts`

- [ ] **Step 3: Implementasi**

Password salah memakai 400 `Password sekarang salah`, bukan 401, karena web menghapus sesi pada setiap 401. `setPassword` untuk `purpose: 'email'` juga mengganti `username` ke `newEmail` dalam transaksi yang sama. `P2002` di sana menjadi 400 link tidak berlaku, dan transaksi batal seluruhnya. Email pemberitahuan pertama menjelaskan bahwa lupa password membatalkan permintaan. Pembatas `mail` dipasang di `POST /account/email`.

- [ ] **Step 4: Jalankan semua pemeriksaan API.** Expected: semua lulus.

- [ ] **Step 5: Commit.** `feat(api): support RT rename and verified email change`

---

### Task 6: Halaman daftar, lupa password, dan buat password

**Files:** Create `apps/admin-web/src/app/{daftar,lupa-password,buat-password}/page.tsx`, `src/components/PublicCard.tsx`, `src/hooks/useAccount.ts`, `tests/account.spec.ts`; Modify `src/app/login/page.tsx`, `src/lib/axios.ts`, `src/lib/demoAdapter.ts`, `tests/admin.spec.ts`

**Interfaces:**
- Consumes: endpoint Task 4
- Produces: `useRegistration()`, `useRegister()`, `useForgotPassword()`, `usePasswordLink(token)`, `useSetPassword()`, `isDemo` diekspor dari `lib/axios`, `PublicCard({ title, description?, children })`

- [ ] **Step 1: Siapkan browser.** Run: `npx playwright install chromium && npm -w @rt-billing/admin-web test`. Expected: tes lama lulus.

- [ ] **Step 2: Tulis tes yang gagal**

`tests/account.spec.ts`, dengan API tiruan seperti `admin.spec.ts`:

```ts
test('register shows the check-email message and submits once on double click', ...);
  // "Gratis selama masa awal." terlihat; 1 request; "Cek email Anda untuk membuat password."
test('closed registration shows Pendaftaran segera dibuka without a form', ...);
test('forgot password always shows the same confirmation', ...);
test('set password shows RT name and email, clears the old session and opens login', ...);
  // sesi lama di localStorage; URL tidak lagi memuat token; setelah simpan: /login dan sesi kosong
test('short or mismatched passwords are blocked before sending', ...);
test('invalid link offers Minta link baru', ...); // menuju /lupa-password/
test('public pages fit 360px and expose labels', ...);
```

- [ ] **Step 3: Jalankan dan pastikan gagal.** Run: `npm -w @rt-billing/admin-web test -- account.spec.ts`

- [ ] **Step 4: Implementasi**

Form daftar mengikuti sketsa di spec. Halaman buat password membaca token dari hash, menghapusnya dari address bar dengan `history.replaceState`, menampilkan nama RT dan email, lalu meminta password dua kali. Setelah berhasil, kosongkan sesi dan `queryClient`. Login: label menjadi `Email or username`, isian awal kosong kecuali mode demo (`admin`), tambah link `Daftar` dan `Lupa password`, dan kosongkan `queryClient` sebelum `setSession`. Di mode demo, ketiga halaman menjelaskan bahwa akun tidak dibuat dan memberi link `Coba demo` ke `/login/`. Tes sesi lama di `admin.spec.ts` harus mengisi username lagi saat login kedua.

- [ ] **Step 5: Jalankan tes web, typecheck, lint, lalu build.** Expected: semua lulus.

- [ ] **Step 6: Commit.** `feat(web): add registration and password pages`

---

### Task 7: Pengaturan RT, tambah iuran, dan panel langkah awal

**Files:** Create `src/app/(app)/pengaturan/page.tsx`, `src/components/GettingStarted.tsx`, `src/hooks/useRt.ts`; Modify `src/components/Sidebar.tsx`, `src/app/(app)/invoices/page.tsx`, `src/app/(app)/dashboard/page.tsx`, `src/hooks/useBillTypes.ts`, `src/lib/demoDb.ts`, `src/lib/demoAdapter.ts`; Test `tests/settings.spec.ts` (baru), `tests/admin.spec.ts`, `tests/demo.spec.ts`. Semua di `apps/admin-web/`.

**Interfaces:**
- Consumes: endpoint Task 2 dan 5, `isDemo` (Task 6)
- Produces: `useRt()` dengan query key `['rt']`, `useRenameRt()`, `useRequestEmailChange()`, `useCreateBillType()`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
test('renaming the RT updates the sidebar without reload', ...);
test('wrong password on email change shows an error and keeps the session', ...);
test('email change confirms and keeps showing the current email', ...);
test('adding a bill type shows it and reports a duplicate name', ...);
test('a zero rate cannot be activated', ...);
  // alert "Isi tarif lebih dari 0 sebelum mengaktifkan."; tidak ada request PUT
test('getting started shows until the first bill exists and links to rates and households', ...);
  // periods [] tampil; periods ['2026-06'] tidak tampil; gagal memuat periods tidak tampil
```

`demo.spec.ts`: ubah nama RT tersimpan lokal, tambah iuran muncul di daftar, dan data demo lama tanpa nama RT tetap terbaca dengan `RT Demo`.

- [ ] **Step 2: Jalankan dan pastikan gagal.** Run: `npm -w @rt-billing/admin-web test -- settings.spec.ts demo.spec.ts`

- [ ] **Step 3: Implementasi**

Menu sidebar `Pengaturan RT` menuju `/pengaturan`; nama RT tampil di bawah merek. Halaman pengaturan mengikuti sketsa di spec. Form tambah iuran berada di atas daftar tarif. Aturan tarif nol berlaku di form edit dan form tambah saat `isActive` dicentang. `GettingStarted` memakai teks tiga langkah dari spec dan menandai langkah yang selesai: ada iuran aktif bertarif lebih dari 0, dan ada warga Active. Di mode demo, bagian ganti email hanya menampilkan penjelasan. Jangan menaikkan `SCHEMA_VERSION`, supaya perubahan demo pengguna tidak hilang.

- [ ] **Step 4: Jalankan tes web, typecheck, lint, lalu build.** Expected: semua lulus.

- [ ] **Step 5: Commit.** `feat(web): add RT settings and first-run guidance`

---

### Task 8: Bukti alur lengkap dan dokumen

**Files:** Create `apps/admin-web/playwright.e2e.config.ts`, `apps/admin-web/e2e/onboarding.spec.ts`; Modify `apps/admin-web/package.json`, `scripts/acceptance.mjs`, `scripts/acceptance-browser.py`, `AGENTS.md`, `OPERATIONS.md`, `ARCHITECTURE.md`, `technical_overview.md`, `rt-billing-mvp.md`, `PROGRESS.md`

**Interfaces:**
- Consumes: seluruh API dan halaman
- Produces: `npm -w @rt-billing/admin-web run test:e2e`, ikut dijalankan setelah `playwright test` di script `test`

- [ ] **Step 1: Tulis tes alur lengkap**

Tes menjalankan API sungguhan dengan SQLite sementara, `REGISTRATION_OPEN=true`, tanpa SMTP, dan membaca link dari stdout. Web dev di port 3412, API di 3413, dengan `CORS_ORIGIN` yang cocok.

```ts
test('a new RT reaches its first bill and cannot see another RT', ...);
  // RT A: daftar, buka link, buat password, login, isi dan aktifkan Iuran Keamanan 50000,
  // tambah warga A-01, Initialize Period: satu tagihan Rp 50.000 dan panel langkah awal hilang.
  // RT B: alur sama dengan warga A-01 lain. Dashboard dan Households B tidak memuat nama warga A.
test('handover: new officer takes over and the old password stops working', ...);
```

- [ ] **Step 2: Jalankan.** Run: `npm -w @rt-billing/admin-web run test:e2e`. Expected: 2 lulus. Jika gagal, perbaiki kode di task pemiliknya, bukan tesnya.

- [ ] **Step 3: Sesuaikan skrip acceptance**

Tambahkan `Rt` dan `PasswordToken` ke snapshot, dan pakai label login baru. Jalankan `npm run test:acceptance` jika Podman ada. Jika tidak ada, catat sebagai belum diverifikasi di `PROGRESS.md`.

- [ ] **Step 4: Perbarui dokumen**

- `AGENTS.md`: tabel API, pola auth baru, dan aturan "setiap service data menerima `rtId` pertama dan punya tes isolasi".
- `OPERATIONS.md`: variabel baru, migrasi ketiga, login ulang sekali, mundur lewat backup, batas akun lama tanpa email, dan prosedur manual saat email serta password hilang. Prosedurnya: catat bukti pemilik, buat backup, hentikan API, dalam satu transaksi ganti `username`, set `passwordHash` ke `'!'`, naikkan `sessionVersion`, hapus token akun, nyalakan API, lalu minta pemilik memakai lupa password. Jangan memakai `NULL`, karena akun itu akan dianggap belum aktif dan nama RT bisa ditimpa lewat pendaftaran.
- `ARCHITECTURE.md`, `technical_overview.md`, dan `rt-billing-mvp.md`: model multi-RT, dan JWT yang tidak lagi sepenuhnya stateless.

- [ ] **Step 5: Verifikasi akhir berurutan**

Run: `npm test && npm run typecheck && npm run lint && npm run build`
Expected: exit 0.

- [ ] **Step 6: Commit.** `test: prove multi-RT onboarding end to end`
