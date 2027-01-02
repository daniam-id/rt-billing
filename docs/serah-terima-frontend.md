# Serah Terima Frontend RT-Billing

Dokumen ini adalah serah terima final frontend untuk sesi backend berikutnya. Isinya hanya konteks frontend yang dapat diverifikasi dari repository, ditambah provenance laporan di luar repo. Tanggal: 2027-01-01 (Asia/Jakarta).

- Baseline resmi frontend: commit `f791fb07e6fa04bae34493df3415df2ff444a141` (`f791fb0`)
- Branch: `feat/frontend-redesign`
- Pull request: `daniam-id/rt-billing#26` (open, draft, base `main` `53a5528`)
- Status: frontend dibekukan untuk cakupan saat ini. Backend belum diaudit; tidak ada klaim siap produksi.

---

## 1. Status akhir frontend dan pembekuan

Baseline resmi frontend adalah commit `f791fb0` di branch `feat/frontend-redesign` (PR #26). Pemilik menyetujui hasil frontend pada commit tersebut dan menyatakan pengembangan frontend selesai untuk cakupan saat ini (frontend freeze).

Fase yang sudah selesai:

1. **Landing Modern Product-Led SaaS sebagai baseline visual**: landing dan dashboard demo memakai satu sistem visual (Geist/Geist Mono, netral + aksen biru, tanpa bayangan, tanpa ungu), landing menyematkan dashboard interaktif di mode demo. Keputusan pemilik menolak arah editorial sebelumnya tercatat di `PROGRESS.md` bagian "Benchmark hero Modern Product-Led SaaS".
2. **Stabilisasi frontend (RTBI-39, tinjauan RTBI-40)**: aksesibilitas, fokus iframe, dialog bersarang, hidrasi rute hash, command palette, reflow 320 sampai 1440 px, pengalihan rute demo, validasi formulir, dan konfigurasi reduced motion Playwright. Commit `a3e4ed2` dan `5a8e34a`.
3. **Optimasi performa dan pengerasan rekayasa (RTBI-41, tinjauan RTBI-42)**: pemisahan chunk pratinjau dari build aktual lewat alias build-time, CSS dan font per rute lewat `PreviewShell`, gambar hero responsif, migrasi `PreviewRuntime` ke TSX tanpa `htm`, penghapusan aset tak terpakai, dan `prefetch={false}` pada halaman 404. Commit `0c315de` dan `f791fb0`.

Aturan pembekuan:

- Tidak ada redesign, fitur baru, atau optimasi lanjutan tanpa persetujuan pemilik.
- Baseline visual `f791fb0` dan tangkapan audit di `docs/audit/2026-12-31-frontend-redesign/` menjadi acuan; perubahan visual hanya dengan persetujuan pemilik.
- Perubahan frontend yang diperlukan untuk integrasi backend harus tetap mempertahankan identitas visual, pemisahan mode demo/aktual, aksesibilitas, performa, dan kualitas interaksi (lihat bagian 12).

## 2. Branch, commit, dan pull request

### 2.1 Rantai commit `feat/frontend-redesign`

Semua commit berada di atas `main` `53a5528559581a106a021286959d3bcec46d6e6c`.

| Commit | Pesan | Ringkasan |
|---|---|---|
| `1db7dd7` | `feat(admin-web): port frontend preview` | Port preview frontend (landing dan dashboard demo) ke runtime React dan static export, termasuk `demoAdapter`, aset, dan font preview. |
| `0111a4a` | `feat(admin-web): overhaul landing page visuals` | Arah landing editorial (kemudian ditolak pemilik dan digantikan arah Modern Product-Led SaaS). |
| `9b07a00` | `feat(admin-web): unify landing with interactive RT Billing dashboard` | Arah Modern Product-Led SaaS: landing dan dashboard interaktif dalam satu iframe, berbagi penyimpanan demo browser. |
| `cb9f8c6` | `Polish landing demo framing, keyboard flow and mobile layout` | Polesan bingkai demo, alur keyboard, dan tata letak mobile. |
| `a3e4ed2` | `fix(web): stabilize preview, accessibility and validation` | Stabilisasi: nama aksesibel, anchor Lenis dan tombol kembali, skip link, hidrasi hash, command palette, fokus modal, landmark, reflow, pengalihan rute demo, validasi formulir, konfigurasi reduced motion. |
| `5a8e34a` | `fix(web): keep iframe focus and close nested dialogs` | Tindak lanjut tinjauan RTBI-40: fokus iframe tidak merebut halaman induk, Escape hanya menutup dialog teratas, trim payload auth, cakupan axe `/benchmark/` dan iframe 390 px. |
| `0c315de` | `perf(web): scope route assets and split preview bundle` | Route group, alias build per mode, sufiks cache webpack, `PreviewShell`, hero `<picture>` dengan preload media, migrasi `PreviewRuntime.tsx`, penghapusan `htm` dan `lingkungan-rt.webp`. |
| `f791fb0` | `fix(web): stop 404 page prefetching landing chunk` | `prefetch={false}` pada tautan `/` di halaman 404 (temuan RTBI-42-01). |

### 2.2 PR #26

- Judul: `feat(web): set product-led landing as visual baseline`
- Status: open, draft, mergeable; base `main` `53a5528`; head `feat/frontend-redesign` pada `f791fb0`.
- CI di `f791fb0`: `verify` lulus (8m41s), `Vercel Preview Comments` lulus, `Vercel` gagal karena prasyarat origin HTTPS `NEXT_PUBLIC_API_URL` dan `NEXT_PUBLIC_SITE_URL` belum diisi pemilik (bukan cacat kode; validasi `next.config.js` tidak dilemahkan).
- PR tetap draft; tidak ada merge, force-push, deploy, atau migrasi.

### 2.3 PR terkait

- Sudah merge ke `main` (ujungnya `53a5528`): PR #13 sampai #22 dan #24. PR #24 (`docs/receipts-design`) adalah commit terakhir di `main` yang menjadi base PR #26.
- Terbuka dan menyentuh backend/docs:
  - **#23 `feat/p1-officer-workflow`** (draft, head `997ca4c`): pembatalan pembayaran tercatat dan alur petugas lebih cepat. Menambah migrasi `20261230180000_payment_events` dan tabel `PaymentEvent`, penolakan 409 untuk aksi dari layar basi (nominal yang terlihat), alur meter rumah demi rumah, dan perbaikan daftar tagihan. PR ini mengubah API dan juga file frontend yang masih berbasis `main` pra-redesign (`demoDb.ts`, komponen `components/landing/*`, hook dan komponen lama). API dan web harus dirilis dan dikembalikan bersama. Belum boleh dirilis sebelum persetujuan migrasi dan pemeriksaan tarif historis.
  - **#25 `docs/payment-rules`** (draft, head `a55038b`): dokumen saja. Mengusulkan koreksi lintas bulan untuk periode tertutup dicatat di periode berjalan, tanggal terima terpisah dari waktu pencatatan, cicilan per tagihan dengan syarat konsistensi dan pemulihan, serta visi saldo kas dan pengeluaran. Dua pertanyaan masih terbuka: kapan periode dianggap ditutup dan perlakuan tagihan Rp0.
  - **#27 `docs/backend-handoff`** (draft, head `f7823f6`): dokumen saja. Menambahkan bagian handover backend dan freeze frontend ke `PROGRESS.md`, mencatat status branch, aturan bisnis yang masih rancangan, penghalang rilis, dan urutan kerja sesi backend. Bagian itu menunjuk laporan audit backend lokal di luar repo (`/home/dnm/programme/rt-billing-design/audit-backend/`) dan melarang menyalin rincian temuan ke repository. Salinan arsip `docs/audit-backend/` ada di branch `origin/docs/handover-2026-12-31` (`7539409`), bukan di branch `docs/backend-handoff`.

Kaitan dengan kontrak frontend: #23 mengubah kontrak API pembayaran, meter, dan daftar tagihan sehingga hook, tipe, `demoAdapter`, dan tes frontend harus disesuaikan; #25 dan #27 belum mengubah kode, tetapi menetapkan aturan dan urutan yang akan menjadi dasar perubahan kontrak berikutnya.

## 3. Arsitektur frontend dan pemisahan mode demo/aktual

### 3.1 Kerangka build

- Next.js 14 App Router dengan `output: 'export'`, `trailingSlash: true`, dan `images.unoptimized: true` di `apps/admin-web/next.config.js`. Semua halaman diprerender saat build; tidak ada server runtime, route handler, atau middleware.
- Variabel `NEXT_PUBLIC_*` ditanam saat build. Perubahan origin atau mode memerlukan build dan deploy ulang.
- Validasi build di `next.config.js`:
  - Pada fase production build yang bukan demo dan bukan `next lint`, `NEXT_PUBLIC_API_URL` wajib berupa origin HTTPS tanpa path dan tanpa garis miring akhir. Loopback hanya diizinkan untuk pengujian lokal dengan `ALLOW_LOCAL_API=true`, di luar Vercel dan di luar indexing.
  - `NEXT_PUBLIC_SITE_URL` divalidasi bila diisi atau bila `INDEX_PUBLIC_SITE=true`.
  - `PUBLIC_INDEX_ENABLED` diturunkan dari `INDEX_PUBLIC_SITE=true` dan hanya aktif di production build non-demo non-preview.
  - Mode demo (`NEXT_PUBLIC_DEMO_MODE=true`) melewati validasi origin API.

### 3.2 Route group dan shell

| Route group | Rute | Layout dan shell | CSS dan font |
|---|---|---|---|
| `(preview)` | `/`, `/benchmark/` (alias noindex) | `apps/admin-web/src/app/(preview)/layout.tsx` merender `PreviewShell`; build aktual menambah preload gambar hero dengan media mobile/desktop | `preview.css` + Geist/Geist Mono |
| `(auth)` | `/login/`, `/daftar/`, `/lupa-password/`, `/buat-password/` | `apps/admin-web/src/app/(auth)/layout.tsx` memuat Inter dengan preload | CSS app/auth + Inter |
| `(app)` | `/dashboard/`, `/households/`, `/invoices/`, `/ledger/`, `/pengaturan/` | `apps/admin-web/src/app/(app)/layout.tsx` merender `AppShell` dari alias `rtb-app-shell` | `ProdAppShell` (Inter + `ProtectedShell`) atau `DemoAppShell` (`PreviewShell` + `DemoRoute`) |
| Root | 404 dan body fallback | `apps/admin-web/src/app/layout.tsx` memuat Inter dengan `preload: false`, `globals.css`, CSS Lenis, Providers, ErrorBoundary, SmoothScroll, MotionRoot | `globals.css` + Inter runtime |

- `PreviewShell` (`apps/admin-web/src/components/preview/PreviewShell.tsx`) memiliki `preview.css` dan font Geist/Geist Mono (`next/font/local` dari `src/app/preview-fonts/`, dengan lisensi OFL di `src/app/preview-fonts/OFL.txt`). Shell ini dipakai bersama oleh layout `(preview)` dan `DemoAppShell` sehingga CSS preview menjadi satu chunk bersama.
- `ProdAppShell` (`apps/admin-web/src/components/shell/ProdAppShell.tsx`) memakai `ProtectedShell` dan Inter; `DemoAppShell` (`apps/admin-web/src/components/shell/DemoAppShell.tsx`) memakai `PreviewShell` dan `DemoRoute`.
- `not-found.tsx` memakai `prefetch={false}` pada tautan `/`, sama seperti logo `PublicCard.tsx`.

### 3.3 Alias build-time dan isolasi cache

Di `next.config.js`:

- `rtb-preview-dashboard` dipetakan ke `src/components/preview/DashboardPreview.tsx` (mode demo, merender `PreviewEntry` dengan view dashboard) atau `src/components/preview/DashboardPreviewStub.tsx` (produksi, mengembalikan `null`). Deklarasi modul ada di `apps/admin-web/src/types/preview-dashboard.d.ts`.
- `rtb-app-shell` dipetakan ke `DemoAppShell.tsx` atau `ProdAppShell.tsx`. Deklarasi ada di `apps/admin-web/src/types/app-shell.d.ts`.
- `config.cache.version` diberi sufiks `|rtb-demo` atau `|rtb-prod` agar build produksi dan demo berurutan tidak memakai chunk satu sama lain.

Akibatnya, dashboard produksi tidak memuat `PreviewRuntime`/`PreviewEntry`, sedangkan mode demo tetap memuat preview penuh.

### 3.4 Runtime preview dan ledger demo

- `apps/admin-web/src/components/preview/PreviewEntry.tsx` memuat `PreviewLanding` atau `PreviewDashboard` dari `apps/admin-web/src/lib/preview/PreviewRuntime.tsx`.
- `apps/admin-web/src/lib/preview/ledger.js` adalah satu-satunya ledger demo, dipakai oleh `PreviewRuntime.tsx` dan `apps/admin-web/src/lib/demoAdapter.ts`. `apps/admin-web/src/lib/preview/ledger.d.ts` mendeklarasikan tipe untuk `ledger.js`.
- `ledger.js` menyimpan status demo ke `localStorage` dengan kunci `rtb1:<mode>`, dengan mode `normal`, `kosong`, atau `besar`. `initializePreviewLedger`, `savePreviewLedger`, dan `resetPreviewLedger` menangani pemuatan, penyimpanan, dan pengembalian data awal. Bila penyimpanan browser penuh atau dimatikan, demo tetap berjalan di memori.
- `apps/admin-web/src/lib/demoAdapter.ts` adalah adapter Axios yang mengimplementasikan rute `/api/v1/...` di browser untuk mode demo, dengan bentuk respons sukses `{ ok: true, data }` dan error `{ ok: false, error }` yang meniru API. Tidak ada permintaan HTTP ke `/api/v1` yang dikirim pada mode demo.
- `apps/admin-web/src/lib/axios.ts` membuat instance Axios dengan `baseURL` dari `NEXT_PUBLIC_API_URL` (fallback `http://localhost:3001` saat development), timeout 15 detik, adapter `demoAdapter` saat `NEXT_PUBLIC_DEMO_MODE=true`, header `Authorization: Bearer <token>` dari Zustand, dan pembersihan sesi plus pengalihan ke `/login` saat 401.
- `apps/admin-web/src/context/useAuthStore.ts` menyimpan sesi di `localStorage` kunci `rt-billing-auth` berisi `{ token, user }`.

### 3.5 Perilaku mode demo (`NEXT_PUBLIC_DEMO_MODE=true`)

- Landing `/` menampilkan hero dan iframe `/dashboard/` yang interaktif, dengan pengalih tampilan Ringkasan/Tagihan/Kuitansi dan tautan buka demo. Contoh di bawah hero (pembayaran, kuitansi, meter, laporan) memakai ledger contoh terpisah di memori agar tidak mengubah data dashboard demo.
- Dashboard demo menampilkan tampilan Ringkasan, Tagihan, Kuitansi, Warga, Laporan, Meter, dan Pengaturan lewat rute hash (`#/`, `#/tagihan`, `#/warga`, `#/meter`, `#/kuitansi`, `#/laporan`, `#/pengaturan`, ditambah detail seperti `#/tagihan/<id>`, `#/warga/<id>`, `#/kuitansi/<nomor>`, `#/meter/<id>`, `#/laporan/tutup`, `#/warga/baru`).
- Rute app `/households`, `/invoices`, `/ledger`, `/pengaturan` dialihkan oleh `DemoRoute` ke `/dashboard/#/warga`, `/dashboard/#/pengaturan/iuran`, `/dashboard/#/laporan`, dan `/dashboard/#/pengaturan`.
- Parameter URL: `?data=kosong` (dataset kosong), `?data=besar` (120 rumah, tarif besar, nama panjang), `?data=normal` atau tanpa parameter (48 rumah). `?uji=putus|gagal|bentrok` menyimulasikan satu gangguan pada pembayaran pertama: `putus` (jawaban hilang, uang tercatat), `gagal` (jawaban hilang, tidak tercatat), `bentrok` (tagihan berubah saat dibayar).
- Halaman `/login/` mode demo memakai adapter (username admin terisi, password fiktif apa pun diterima, tanpa akun dibuat); `/daftar/`, `/lupa-password/`, `/buat-password/` menampilkan pemberitahuan mode demo tanpa pendaftaran atau email nyata.
- Mode demo tidak pernah memanggil `/api/v1`: semua panggilan ditangani `demoAdapter` di browser dan data hanya disimpan di `localStorage`. Audit ekspor statis demo memastikan 0 permintaan `/api/v1` di 17 halaman.

### 3.6 Perilaku mode aktual (`NEXT_PUBLIC_DEMO_MODE=false` atau tidak diset)

- Landing `/` menampilkan hero dengan gambar tangkapan dashboard responsif (`<picture>` dengan `dashboard-desktop.webp`/`dashboard-mobile.webp`, `fetchPriority="high"`), CTA mengarah ke `/login/`, dan tidak menyematkan iframe. `/benchmark/` adalah alias noindex dari halaman yang sama.
- `/dashboard/` merender dashboard aktual ber-API melalui `ProdAppShell` dan `ProtectedShell`; tanpa sesi valid dialihkan ke `/login/`. `/households/`, `/invoices/`, `/ledger/`, `/pengaturan/` memakai shell dan halaman app aktual.
- Halaman auth berbicara ke API melalui hook (`useLogin`, `useAccount`). Validasi email klien memakai `isValidEmail` di `apps/admin-web/src/lib/validation.ts` dan nilai dikirim setelah trim.
- Dashboard produksi, halaman auth, dan 404 tidak memuat runtime pratinjau atau chunk preview. Landing produksi memuat `PreviewRuntime` untuk merender landing, tetapi tidak menyematkan iframe dashboard dan memakai gambar tangkapan statis.

## 4. Design system dan baseline visual

- `DESIGN.md` menetapkan identitas: Modern Product-Led SaaS untuk buku kas RT, bahasa Indonesia, tanpa buzzword, tanpa em dash, tanpa gradient/glow, tanpa bayangan, tanpa ungu/violet, tema terang saja.
- Token app/auth ada di `apps/admin-web/src/styles/globals.css` dan `apps/admin-web/tailwind.config.ts`: kanvas `#FFFFFF`, permukaan `#F8FAFC`, garis `#E2E8F0`, teks `#0F172A`/`#475569`/`#64748B`, aksen `#2563EB`, warna status `success #047857`, `warning #B45309`, `danger #B91C1C`; radius 6/8/12/full; Inter untuk app/auth.
- Runtime preview/demo memakai `apps/admin-web/src/styles/preview.css` yang di-scope di bawah `.rt-preview` dengan variabel CSS sendiri (netral dingin, aksen biru, warna status hanya untuk status, tanpa bayangan), serta font Geist dan Geist Mono. Pengecualian global hanya aturan integrasi Lenis (`html.lenis`, `html:has(.rt-preview ...)`).
- Struktur landing yang disetujui (lihat `PreviewRuntime.tsx` bagian landing dan `Hero.tsx`): bilah navigasi atas, hero dengan ilustrasi SVG `Neighborhood`, judul dan aksi, serta showcase dashboard tertanam (iframe demo atau gambar tangkapan aktual), bagian "Satu petak, satu rumah" (denah), bagian fitur "Dari pembayaran ke kuitansi" (pembayaran, kuitansi, meter air, laporan), bagian "Cara kerja" empat langkah, FAQ memakai `<details>/<summary>`, CTA penutup, dan footer dengan tautan halaman dan demo. `/benchmark/` memakai halaman yang sama dengan metadata `noindex, nofollow`.
- Struktur dashboard: sidebar navigasi (Ringkasan, Tagihan, Warga, Meter air, Kuitansi, Laporan, Pengaturan), header/tab bar mobile dengan menu "Lainnya", denah tagihan dengan filter status, kartu KPI, tabel tagihan/kuitansi/warga, lembar pembayaran dan kuitansi, dialog pembatalan/tanggal, command palette (Ctrl+K atau `/`), serta pengaturan iuran, profil RT, dan data demo.
- Motion memakai GSAP (`apps/admin-web/src/lib/gsap.ts`, `motion.ts`) dan Lenis untuk smooth scroll desktop dengan pointer halus; `prefers-reduced-motion` menonaktifkan animasi dan Lenis. `SmoothScroll.tsx` mengecualikan `/benchmark/` agar Lenis tidak ganda.
- Baseline visual resmi: commit `f791fb0` dan bukti tangkapan di `docs/audit/2026-12-31-frontend-redesign/`:
  - `visual-before/` dan `visual-after/`: landing dan dashboard desktop/mobile dari tahap porting awal.
  - `landing-overhaul/`: dokumentasi arah editorial yang ditolak pemilik.
  - `product-led/` dan `product-led/polish/`: bukti landing Modern Product-Led SaaS.
  - `hero1440.png`, `hero390.png`: tangkapan hero.
- Aturan freeze: perubahan visual hanya dengan persetujuan pemilik. Tangkapan regresi di luar repo ada di `~/.capy/artifacts/captain-rt-billing/renders/RTBI-39/` dan `renders/RTBI-41/` (provenance, bukan bagian repo).

## 5. Hasil pengujian dan pengukuran performa

Semua angka berikut adalah hasil final pada `f791fb0` (atau `0c315de` untuk pengukuran sebelum/sesudah yang tidak berubah oleh `f791fb0`), dilaporkan ulang oleh reviewer independen RTBI-42.

### 5.1 Pemeriksaan kualitas dan pengujian

| Pemeriksaan | Hasil |
|---|---|
| `npm run typecheck` (kedua workspace) | lulus |
| `npm run lint` | lulus; admin-web "No ESLint warnings or errors", api-server `--max-warnings 0` |
| Unit admin-web (`npm -w @rt-billing/admin-web run test:unit`) | 3/3 lulus |
| API (`npm -w @rt-billing/api-server run test`) | 86/86 lulus (setelah `npx prisma generate`) |
| Python (`python3 -m unittest discover -s scripts/tests -v`) | 4/4 lulus |
| E2E onboarding (`playwright.e2e.config.ts`) | 2/2 lulus (API nyata, SQLite sementara, console mail) |
| Playwright produksi (Chromium 1260) | 109/109 lulus |
| Playwright preview (Chromium 1260, mode demo) | 31/31 lulus |
| Firefox 1589 | preview 31/31 (ekspor statis demo) dan produksi 33/33 (`stabilization.spec.ts` + `public.spec.ts` pada ekspor statis produksi) |
| Build produksi dan demo | keduanya lulus, 16 halaman statis per mode |
| CI GitHub `verify` di `f791fb0` | lulus (8m41s) |
| `npm run test:acceptance` | belum dijalankan (Podman tidak tersedia di perangkat) |

### 5.2 Ukuran build dan transfer

First Load JS dari laporan build:

| Mode | `/` | `/dashboard/` | Shared |
|---|---|---|---|
| Produksi | 136 kB | 215 kB | 87,3 kB |
| Demo | 135 kB | 252 kB | 87,3 kB |

Catatan: build produksi yang tidak menyetel `NEXT_PUBLIC_DEMO_MODE=false` secara eksplisit menyisakan polyfill `process` sekitar 1,5 sampai 2 KB gzip. Reviewer dengan env parity (`NEXT_PUBLIC_DEMO_MODE=false`) mengukur `/` 134 kB; arah penurunan dan angka `/dashboard/` 215 kB sama.

Penurunan transfer byte gzip (sebelum `5a8e34a` ke sesudah `0c315de`/`f791fb0`, satu run lokal):

| Rute | Selisih transfer gzip |
|---|---|
| Landing produksi desktop | -11,3% |
| Landing produksi mobile | -33,7% (hanya `dashboard-mobile.webp`, 45,5 KB) |
| Login produksi | -28,5% |
| Dashboard produksi (auth) | -25,3% |
| Landing demo | -15,3% |
| Dashboard demo | -15,4% |
| Halaman 404 produksi (setelah `f791fb0`) | -12,6% |

Perubahan pendukung: CSS app/auth 16.741 ke 7.604 B gzip; font app/auth 3 ke 1 (100.728 ke 46.928 B, hanya Inter); font landing 3 ke 2 (Geist + Geist Mono); font demo 6 ke 4; CSS preview terpecah dua berkas (+847 B gzip) yang tertutup penghematan JS dan font. Semua CLS 0.

### 5.3 Lighthouse (median 3 run per halaman/preset)

| Halaman | Preset | Perf | LCP | A11y | Best Practices | CLS |
|---|---|---|---|---|---|---|
| Login produksi | mobile | 0,91 ke 0,97 | 3451 ke 2670 ms | 1,0 | 1,0 | 0 |
| Dashboard demo | mobile | 0,91 ke 0,93 | 3521 ke 3175 ms | 1,0 | 1,0 | 0 |

Seluruh 24 run sesudah optimasi memiliki aksesibilitas 1,0, best-practices 1,0, dan CLS 0. Metrik single-run `measure.mjs` bervariasi antar-run; median Lighthouse dipakai sebagai acuan stabilitas.

### 5.4 Audit aksesibilitas, responsif, dan pemisahan mode

- Audit ekspor statis: produksi 12 halaman dan demo 17 halaman (termasuk iframe landing, seluruh tampilan dashboard, detail, halaman auth, dan 404) pada lebar 320 sampai 1440 px, reflow 200%, dan axe WCAG 2.2 AA di 390/1440 px: 0 pelanggaran axe, 0 overflow, 0 reflow.
- Mode demo: 0 permintaan `/api/v1` di 17 halaman; landing produksi CTA ke `/login/`; `/dashboard/` tanpa sesi dialihkan ke `/login/`; pengalihan rute demo tetap bekerja.
- Regresi visual: 39/46 render identik piksel dengan tangkapan sebelum `0c315de`; 7 sisanya hanya beda anti-aliasing sub-piksel (2 sampai 24 piksel, delta kanal maksimum 1). Dibanding baseline RTBI-39 yang disetujui: 38 identik, 6 hanya berbeda karena pergantian tanggal periode (2026-12 ke 2027-01), 2 anti-aliasing. Halaman auth tanpa sesi diverifikasi terpisah 8/8 identik.

### 5.5 Tinjauan independen dan provenance

- RTBI-40 (stabilisasi): PASS WITH FIXES pada `a3e4ed2`, PASS pada `5a8e34a`.
- RTBI-42 (optimasi dan hardening): PASS pada `0c315de` dan PASS setelah re-verifikasi `f791fb0`; temuan P2 RTBI-42-01 ditutup di `f791fb0`, dua catatan P3 dicatat di bagian 6.
- Laporan lengkap berada di luar repo (artefak Kapten):
  - `~/.capy/artifacts/captain-rt-billing/reports/RTBI-39.md`
  - `~/.capy/artifacts/captain-rt-billing/reports/RTBI-40.md`
  - `~/.capy/artifacts/captain-rt-billing/reports/RTBI-41.md`
  - `~/.capy/artifacts/captain-rt-billing/reports/RTBI-42.md`
  - `~/.capy/artifacts/captain-rt-billing/reports/frontend-stabilization.md`
  - `~/.capy/artifacts/captain-rt-billing/reports/frontend-performance-hardening.md`
- Render sebelum/sesudah: `~/.capy/artifacts/captain-rt-billing/renders/RTBI-39/` dan `renders/RTBI-41/`. Bukti kerja mentah: `~/.capy/work/rtbi-39/`, `rtbi-40-review/`, `rtbi-41/`, `rtbi-42-review/`.

## 6. Technical debt yang masih tersisa

- **Belum ada tes otomatis untuk pemisahan chunk per mode build** (RTBI-42-03): produksi `/dashboard` tanpa runtime pratinjau dan `/login` tanpa prefetch landing dibuktikan lewat build, laporan bundle, dan pengukuran jaringan, bukan tes regresi. Suite yang ada tidak diubah atau dilemahkan.
- **`ledger.js` bertipe hanya lewat `ledger.d.ts`**: deklarasi tipe ditulis tangan dan tidak memeriksa isi JavaScript `ledger.js`; perubahan pada `ledger.js` harus disertai pembaruan `ledger.d.ts`.
- **Lighthouse hanya lokal dan simulasi**: bukan data lapangan atau CrUX; metrik single-run bervariasi sehingga median 3-run yang dipakai.
- **Guard klik 350 ms setelah dialog ditutup** di `PreviewRuntime.tsx` (listener klik capture): mencegah klik tak sengaja segera setelah dialog ditutup, tetapi dapat terasa sebagai klik yang diabaikan; belum ada tes khusus.
- **Penamaan render `app-login-*.png`** di set RTBI-39 dan RTBI-41: fixture capture memasang token sebelum membuka `/login/`, sehingga halaman teralih ke `/dashboard/` dan tangkapan menampilkan dashboard terautentikasi. Ini sudah ada sejak baseline RTBI-39; tidak ada perubahan produk. Baseline render berikutnya harus menangkap halaman auth tanpa fixture auth.
- **CSS preview terpecah dua berkas**: rute landing/benchmark/dashboard demo memuat 17.888 B gzip (naik 1.147 B dari 16.741 B), tertutup penghematan JS dan font; tidak ada regresi transfer total.
- **Dua deklarasi Inter** di CSS (root `preload: false` dan instance preload di auth/app) menambah 284 B gzip CSS; runtime hanya mengunduh satu berkas Inter. Halaman 404 memuat Inter saat runtime dari CSS tanpa preload.
- **`PreviewRuntime.tsx` besar (sekitar 1.046 baris) dan styling preview memakai CSS ter-scope** di `preview.css`, bukan utility Tailwind. Ini disengaja untuk menjaga tampilan preview; belum dimigrasi.
- **`demoAdapter.ts` adalah tiruan API di browser**: semantiknya harus diselaraskan manual bila kontrak API berubah.
- Observasi RTBI-40 yang belum diubah: setelah konfirmasi pembatalan kuitansi di dialog bersarang, fokus jatuh ke `<body>` karena tombol pemicu sudah tidak terpasang (lembar kuitansi tetap terbuka dan Escape tetap bekerja); tes fokus iframe penulis memakai `page.goto('/')` yang menunggu iframe `load`, sehingga jendela balapan pra-hidrasi hanya diuji harness reviewer.
- **Vercel belum bisa deploy** sampai pemilik mengisi `NEXT_PUBLIC_API_URL` HTTPS dan `NEXT_PUBLIC_SITE_URL`; ini prasyarat pemilik, bukan cacat kode.

## 7. Keterbatasan pengujian

- `npm run test:acceptance` belum dijalankan: Podman tidak tersedia di perangkat ini (Docker ada). Status: belum terverifikasi.
- WebKit/Safari tidak diuji: cache Playwright di perangkat hanya berisi Chromium 1260 dan Firefox 1589, dan Playwright 1.57 melaporkan WebKit tidak didukung di OS ini.
- Pembaca layar native tidak diuji (tidak tersedia di perangkat). Verifikasi aksesibilitas memakai axe WCAG 2.2 AA dan pemeriksaan keyboard/fokus.
- Browser yang diuji: Chromium 1260 dan Firefox 1589. Konfigurasi Playwright di repo hanya mengatur Chromium; pengujian Firefox memakai konfigurasi scratch di luar repo.
- Lighthouse hanya lokal dengan simulasi throttling; tidak ada data lapangan.
- Tidak ada deployment atau Vercel: build Vercel gagal sampai `NEXT_PUBLIC_API_URL` HTTPS dan `NEXT_PUBLIC_SITE_URL` diisi pemilik. Tidak ada database produksi, kredensial nyata, atau API eksternal yang dipakai. Alur API nyata diuji lewat spesifikasi Playwright dengan API tiruan dan e2e onboarding dengan SQLite sementara; preview aktual hanya memakai DB sintetis lokal dan servernya sudah ditutup.
- Backend belum diaudit. Dokumen ini dan seluruh pekerjaan frontend tidak menyatakan aplikasi siap produksi.
- Data demo sepenuhnya sintetis dan tidak pernah dikirim ke API atau SQLite.

## 8. Dependensi frontend terhadap API dan aturan bisnis backend

### 8.1 Endpoint yang dipakai frontend

Sumber: `apps/admin-web/src/hooks/*`, `apps/admin-web/src/lib/axios.ts`, `apps/admin-web/src/lib/billing.ts`, dan `technical_overview.md` §2.2.

| Method | Endpoint | Dipakai di | Catatan |
|---|---|---|---|
| `GET` | `/api/v1/auth/registration` | `useAccount.ts` (`useRegistration`) | Status pendaftaran publik; halaman `/daftar/` dan CTA landing. |
| `POST` | `/api/v1/auth/login` | `useLogin.ts` | Menerima email atau username dan password; mengembalikan `{ token, user }`. |
| `POST` | `/api/v1/auth/register` | `useAccount.ts` (`useRegister`) | Pendaftaran RT mandiri; hanya saat `REGISTRATION_OPEN=true`. |
| `POST` | `/api/v1/auth/forgot-password` | `useAccount.ts` (`useForgotPassword`) | Respons sama untuk email ada atau tidak. |
| `POST` | `/api/v1/auth/password-link` | `useAccount.ts` (`usePasswordLink`) | Memeriksa link tanpa mengonsumsinya. |
| `POST` | `/api/v1/auth/set-password` | `useAccount.ts` (`useSetPassword`) | Mengonsumsi link dan menaikkan `sessionVersion`. |
| `GET` | `/api/v1/rt` | `useRt.ts` (`useRt`) | Profil RT milik sesi (`id`, `name`, `username`). |
| `PUT` | `/api/v1/rt` | `useRt.ts` (`useRenameRt`) | Ganti nama RT. |
| `POST` | `/api/v1/account/email` | `useRt.ts` (`useRequestEmailChange`) | Ganti email dengan verifikasi; butuh password saat ini. |
| `GET` | `/api/v1/households` | `useHouseholds.ts` | Daftar warga. |
| `POST` | `/api/v1/households` | `useHouseholds.ts` (`useCreateHousehold`) | Tambah warga. |
| `PUT` | `/api/v1/households/:id` | `useHouseholds.ts` (`useUpdateHousehold`) | Ubah warga. |
| `DELETE` | `/api/v1/households/:id` | `useHouseholds.ts` (`useDeleteHousehold`) | Hapus warga; riwayat tagihan dibatasi `onDelete: Restrict`. |
| `GET` | `/api/v1/bill-types` | `useBillTypes.ts` | Daftar jenis iuran. |
| `POST` | `/api/v1/bill-types` | `useBillTypes.ts` (`useCreateBillType`) | Tambah jenis iuran. |
| `PUT` | `/api/v1/bill-types/:id` | `useBillTypes.ts` (`useUpdateBillType`) | Ubah tarif dan status aktif untuk tagihan berikutnya. |
| `POST` | `/api/v1/billing/initialize` | `useMutations.ts` (`useInitializePeriod`) | Buat tagihan periode; duplikat 409. |
| `DELETE` | `/api/v1/billing/reset/:period` | `useMutations.ts` (`useResetPeriod`) | Hapus tagihan periode yang belum dibayar. |
| `PUT` | `/api/v1/billing/pay/:id` | `useMutations.ts` (`useMarkPaid`) | Tandai lunas sekali; replay mengembalikan nominal dan waktu asli. |
| `PUT` | `/api/v1/billing/meter/:id` | `useMutations.ts` (`useUpdateMeter`) | Isi atau koreksi meter air; tagihan lunas terkunci. |
| `GET` | `/api/v1/billing/records?period=YYYY-MM` | `useBilling.ts` (`useBillingRecords`), `useMutations.ts` (`useCheckPayment`) | Daftar tagihan periode; `useCheckPayment` memeriksa ulang pembayaran yang belum pasti. |
| `GET` | `/api/v1/dashboard?period=YYYY-MM` | `useBilling.ts` (`useDashboard`) | Agregasi KPI. |
| `GET` | `/api/v1/dashboard/periods` | `useBilling.ts` (`usePeriods`) | Daftar periode yang punya tagihan. |

`GET /health` adalah endpoint kesiapan API, tidak dipanggil hook frontend.

### 8.2 Bentuk respons dan error

- Sukses: `{ ok: true, data: ... }`; hook membaca `res.data.data`.
- Error: `{ ok: false, error: string, details?: unknown }`. `getErrorMessage` di `axios.ts` mengambil pesan string pertama dari `details` (termasuk nested), lalu `error`, lalu `err.message`, dan memastikan diakhiri tanda baca; tanpa respons jaringan mengembalikan pesan koneksi.
- 401 pada interceptor respons: menghapus sesi (`rt-billing-auth`) dan cache TanStack Query, lalu mengalihkan ke `/login` bila belum di halaman login.
- Kode status yang ditangani UI: 400 validasi/aturan bisnis, 401 auth/sesi, 403 pendaftaran ditutup, 404 tidak ditemukan atau milik RT lain, 409 konflik/duplikat, 429 batas laju.

### 8.3 JWT dan sessionVersion

- Token JWT dikirim sebagai `Authorization: Bearer <token>`; `requireAuth` memverifikasi token lalu memuat user, `rtId`, dan `sessionVersion` dari database pada setiap permintaan. User yang hilang atau `sessionVersion` tidak cocok menghasilkan 401.
- Perubahan password atau email menaikkan `sessionVersion` dan mengakhiri sesi lama; pengguna harus login ulang. Frontend tidak menduplikasi logika `sessionVersion`; ia hanya bereaksi pada 401.
- `rtId` hanya berasal dari `requireAuth`, tidak pernah dari URL, body, atau query. ID milik RT lain dijawab 404.

### 8.4 Aturan bisnis yang harus dipertahankan

Sumber aturan: `technical_overview.md` §2.2 dan §4.3, `rt-billing-mvp.md`, `prd.md`, `docs/rancangan-kuitansi.md`, serta PR #25 (masih draft) untuk aturan yang belum diimplementasikan.

- **Periode**: format ketat `YYYY-MM` (regex Zod).
- **Jatuh tempo**: tagihan periode `YYYY-MM` jatuh tempo sampai 23:59:59 WIB tanggal 10 bulan berikutnya; mulai 00:00 WIB tanggal 11 (UTC+7) tagihan Pending yang belum dibayar dilaporkan sebagai Overdue. Tagihan Paid tetap Paid; status turunan tidak menulis ulang nominal, snapshot tarif, atau riwayat pembayaran.
- **Idempotensi pembayaran**: `PUT /billing/pay/:id` menandai Paid satu kali; replay mengembalikan nominal dan waktu asli. UI pembayaran mempertahankan input dan alur pemeriksaan (`useCheckPayment`) tanpa mengirim ulang pembayaran yang belum pasti.
- **Reset periode**: hanya boleh bila belum ada tagihan Paid; jika ada, 400. Inisialisasi ganda 409.
- **Snapshot tarif**: inisialisasi menyimpan snapshot tarif dan jenis; iuran Flat langsung punya total, iuran Variable menunggu meter. Tarif baru hanya berlaku untuk tagihan yang dibuat sesudahnya.
- **Desimal dan meter**: meter bilangan bulat dalam batas (0 sampai 2147483647), `finalMeter >= initialMeter`, `totalAmount = (finalMeter - initialMeter) * ratePerUnitSnapshot` dihitung server dengan Decimal; tagihan Paid tidak bisa diubah meter-nya. Frontend memformat dan mem-parse rupiah Indonesia (titik ribuan, koma desimal, maksimal 999.999.999,99) di `lib/billing.ts` untuk tampilan dan validasi input, bukan sebagai sumber kebenaran perhitungan.
- **Isolasi RT**: setiap service data menerima `rtId` pertama; ID RT lain dijawab 404.
- **Kebijakan pendaftaran**: `REGISTRATION_OPEN` default `false`; di production `true` menolak start tanpa `SMTP_URL`, `MAIL_FROM`, dan `WEB_URL` ber-`https://`. Frontend membaca status lewat `GET /auth/registration` dan menampilkan CTA pendaftaran atau fallback ke masuk sesuai status.
- **Pembatalan kuitansi dengan alasan**: rancangan dan kontraknya ada di `docs/rancangan-kuitansi.md` serta PR #23 (pembatalan pembayaran tercatat, role admin, alasan wajib, `PaymentEvent`) dan PR #25 (koreksi periode tertutup, tanggal terima, cicilan). API `main` saat ini belum menyediakan endpoint pembatalan; di frontend fitur ini masih khusus demo.
- **Frontend tidak menduplikasi logika bisnis** di luar validasi tampilan: format email (`validation.ts`), format/parse nominal dan meter (`lib/billing.ts`), serta pesan error. Perhitungan tagihan, status Overdue, idempotensi, snapshot, dan isolasi RT tetap di server.

## 9. Fitur yang masih khusus demo

Semua fitur berikut berjalan di `PreviewRuntime.tsx` dan `ledger.js`, tersimpan di `localStorage` (`rtb1:<mode>`), dan tidak mengirim data ke API atau SQLite. Di mode aktual fitur-fitur ini belum ada atau belum diekspos.

- **Ledger demo**: data sintetis 48 rumah (normal), 120 rumah dengan tarif besar dan nama panjang (`?data=besar`), atau kosong (`?data=kosong`); riwayat Juli sampai Desember 2026, kuitansi bernomor, dan beberapa bulan tertutup. Tombol "Kembalikan data awal" di Pengaturan > Data demo.
- **Pembayaran**: pembayaran penuh, sebagian, cicilan, dan satu pembayaran untuk beberapa tagihan atau beberapa periode; alokasi uang ke tagihan tertua; nominal tunai dan pratinjau draf kuitansi sebelum simpan; validasi tanggal terima; catatan keterlambatan; status "belum pasti" saat jawaban hilang dan pemeriksaan ulang; simulasi gangguan `?uji=putus|gagal|bentrok`.
- **Kuitansi**: penomoran berlanjut (`noText`), pratinjau/lembar kuitansi, unduh PDF, cetak, salin teks, pembatalan dengan alasan, perubahan tanggal terima dengan alasan, daftar dan detail kuitansi, kuitansi untuk beberapa periode.
- **Meter air**: isian baris demi baris dengan fokus pindah ke rumah berikutnya, meter awal mengikuti bulan sebelumnya, validasi pemakaian, koreksi meter dengan alasan, daftar meter belum/sudah diisi.
- **Warga**: tambah, ubah, hapus dengan validasi duplikat (termasuk pencocokan nomor rumah `sameKey`), pencarian, filter status, urutan alami, status aktif/tidak aktif.
- **Iuran dan tarif**: tambah dan ubah jenis iuran (tetap atau dari meter), aktivasi/nonaktivasi, validasi format tarif.
- **Periode dan laporan**: buat periode baru, lengkapi periode, tutup buku dengan daftar periksa dan konfirmasi, batalkan periode terbaru bila belum ada meter/pembayaran, laporan per bulan/tanggal terima/per iuran, tunggakan, grafik uang masuk.
- **Denah tagihan**: petak per rumah, filter status (Tunggakan, Belum dibayar, Sebagian, Menunggu meter, Lunas), tooltip, klik untuk membayar.
- **Command palette**: Ctrl+K atau `/` untuk membuka halaman, aksi (tambah warga, tutup buku), mencari rumah dan kuitansi; navigasi keyboard dan Escape.
- **Login demo**: halaman `/login/` mode demo memakai adapter (username admin, password fiktif, tanpa akun dibuat); halaman daftar/lupa/buat password menampilkan pemberitahuan mode demo.
- **Profil RT dan data demo**: nama RT, lingkungan, nama petugas di Pengaturan > Profil RT; pengaturan kumpulan data dan simulasi gangguan di Pengaturan > Data demo; pengalihan rute `/households`, `/invoices`, `/ledger`, `/pengaturan` ke tampilan dashboard demo.

Yang belum ada di API aktual:

- Pembatalan pembayaran/kuitansi dengan alasan dan jejak audit (dirancang di PR #23, belum merge).
- Entitas kuitansi, penomoran kuitansi, unduh PDF, cetak, salin teks, perubahan tanggal terima.
- Cicilan per tagihan dan alokasi pembayaran (baru berupa rancangan di PR #25; API `main` menandai satu tagihan Paid).
- Tutup buku/periode tertutup dan laporan per bulan/tanggal/iuran (API hanya punya KPI dashboard dan daftar periode).
- Koreksi meter dengan alasan di luar `PUT /billing/meter/:id`, serta validasi pemakaian tidak wajar di sisi klien.
- Profil RT dengan lingkungan dan nama petugas (API hanya nama RT), pengaturan data demo, reset data demo, dan simulasi gangguan.
- `POST /account/email` ada di API aktual tetapi ditolak di mode demo; pendaftaran dan email nyata tidak berjalan di mode demo.

Data demo sepenuhnya sintetis (nama, rumah, nominal, dan tanggal di `ledger.js`). Tidak ada data demo yang dikirim ke API atau SQLite, dan mode demo tidak membuat permintaan jaringan ke `/api/v1`.

## 10. Risiko integrasi dengan perubahan backend mendatang

- **PR backend terbuka**:
  - #23 (`feat/p1-officer-workflow`) mengubah API dan file frontend sekaligus, tetapi file frontend-nya masih berbasis `main` pra-redesign (`demoDb.ts`, `components/landing/*`, hook dan komponen lama). Saat diintegrasikan, perubahan kontraknya harus di-porting ke baseline `f791fb0` tanpa menimpa identitas visual; `demoDb.ts` sudah dihapus di branch frontend dan digantikan `ledger.js`/`demoAdapter.ts`. PR #23 juga mewajibkan API dan web dirilis dan dikembalikan bersama karena API baru menolak aksi dari layar basi dengan 409.
  - #25 (`docs/payment-rules`) menetapkan aturan koreksi periode tertutup, tanggal terima, cicilan, dan saldo kas. Keputusan yang masih terbuka (kapan periode ditutup, perlakuan tagihan Rp0) akan memengaruhi UI laporan, kuitansi, dan pembayaran.
  - #27 (`docs/backend-handoff`) mencatat penghalang rilis, urutan kerja backend, dan lokasi laporan audit lokal; jangan menyalin rincian temuan audit ke repo.
- **Perubahan kontrak memutus hook dan parsing bertipe**: tipe di `src/hooks/*.ts` (`BillRecord`, `DashboardKPI`, `Household`, `BillType`, `RtProfile`, `RegistrationStatus`, `PasswordLinkInfo`) dan bentuk respons `{ ok: true, data }` dipakai langsung oleh halaman dan tes. Perubahan nama field, tipe `totalAmount`/`ratePerUnit` (string desimal), status `paymentStat`, `paidAt`, atau relasi bertingkat akan merusak tampilan dan tes; `demoAdapter` juga harus menyesuaikan DTO.
- **Aturan ledger demo bisa berbeda dari aturan backend**: `ledger.js` memakai tanggal tetap `TODAY = '2026-12-30'`, aturan jatuh tempo sendiri, `sameKey` untuk nomor rumah, pembatalan/ubah tanggal, cicilan, dan tutup buku; `demoAdapter.ts` menurunkan status `Paid`/`Overdue`/`Pending` dari nominal dan `isLate`. Backend adalah sumber kebenaran untuk status Overdue, Decimal, snapshot, idempotensi, dan isolasi RT. Jangan mengasumsikan paritas demo dengan API; perbarui keduanya atau beri label demo dengan jelas.
- **Endpoint baru butuh pekerjaan frontend**: fitur demo (pembatalan, ubah tanggal, cicilan, tutup buku, laporan, kuitansi PDF, profil RT lengkap) belum memiliki hook, halaman, atau komponen di mode aktual. Mengaktifkan endpoint baru bukan sekadar menyalakan flag; perlu hook, tipe, UI, dan tes baru.
- **Perubahan auth dan sesi**: payload JWT, `sessionVersion`, respons login `{ token, user }`, dan perilaku 401 memengaruhi `useAuthStore` (kunci `rt-billing-auth`), interceptor Axios, dan pengalihan `/login`. Perubahan masa berlaku atau penanganan sesi harus diselaraskan dengan e2e onboarding.
- **Envelope error**: perubahan bentuk `{ ok: false, error, details }` atau kode status (misalnya 409 untuk aksi dari layar basi) memengaruhi `getErrorMessage` dan alur pemulihan pembayaran.
- **CORS dan origin build**: `CORS_ORIGIN` API harus sama persis dengan origin web; `NEXT_PUBLIC_API_URL` tertanam di build sehingga perubahan origin memerlukan build ulang. Loopback hanya untuk pengujian lokal dengan `ALLOW_LOCAL_API=true`; jangan menaruh rahasia di variabel `NEXT_PUBLIC_*`.
- **Kebijakan pendaftaran**: `REGISTRATION_OPEN` default `false`; di production `true` mewajibkan `SMTP_URL`, `MAIL_FROM`, dan `WEB_URL` HTTPS. Perubahan kebijakan memengaruhi `/daftar/` dan CTA landing; rate limit per IP disimpan di memori proses sehingga hanya aman untuk satu instance API.
- **Tutup periode dan penomoran kuitansi**: belum ada di API. Rancangan PR #25 dan `docs/rancangan-kuitansi.md` akan menentukan kontrak baru; penomoran kuitansi demo bersifat lokal per browser dan tidak boleh dianggap sama dengan skema backend nanti.
- **Kewajiban menjalankan ulang suite regresi frontend setelah perubahan kontrak API**: minimal typecheck, lint, unit, Playwright utama, Playwright preview, e2e onboarding, dan build kedua mode; bila menyentuh tampilan, tambah audit axe/overflow dan regresi visual terhadap baseline `f791fb0`.
- **Batasan static export**: tidak ada server runtime, SSR, route handler, atau middleware; semua halaman diprerender saat build; `NEXT_PUBLIC_*` dan mode ditanam saat build; halaman 404 adalah `404.html` statis; `trailingSlash` berarti rute berupa direktori `index.html`; perubahan origin, mode, atau metadata memerlukan build dan deploy ulang.

## 11. Instruksi menjalankan, membangun, menguji, dan memverifikasi

Semua perintah dijalankan dari akar repo.

### 11.1 Instalasi dan Prisma

```bash
npm ci
cd apps/api-server && npx prisma generate && cd ../..
```

`npm ci` tidak selalu menjalankan install script Prisma; jalankan `npx prisma generate` sebelum tes API. Jangan pernah menjalankan seed secara implisit atau memakai database produksi.

### 11.2 Server pengembangan

```bash
npm -w @rt-billing/api-server run dev   # API di :3001
npm -w @rt-billing/admin-web run dev    # Web di :3000 (next dev)
```

Mode demo untuk pengembangan lokal dapat memakai `NEXT_PUBLIC_DEMO_MODE=true npm -w @rt-billing/admin-web run dev`.

### 11.3 Pengujian

```bash
# Semua tes root: workspace test (api-server + admin-web) lalu tes Python
npm test

# Rincian komponen
npm -w @rt-billing/admin-web run test:unit                 # node --test tests/unit/*.test.mjs
cd apps/admin-web && npx playwright test                   # Playwright utama, :3411, mode produksi
cd apps/admin-web && npx playwright test --config playwright.preview.config.ts  # preview/demo, :3412
npm -w @rt-billing/admin-web run test:e2e                  # onboarding: web :3412, API :3413, SQLite sementara
npm -w @rt-billing/api-server run test                     # 86 tes API (butuh prisma generate)
python3 -m unittest discover -s scripts/tests -v           # 4 tes skrip

# Pemeriksaan statis
npm run typecheck
npm run lint
```

- `npm -w @rt-billing/admin-web run test` menjalankan unit, Playwright utama, dan e2e onboarding sekaligus.
- Konfigurasi Playwright:
  - `playwright.config.ts`: testDir `tests` (mengabaikan `preview/` dan `unit/`), baseURL `http://127.0.0.1:3411`, webServer `next dev` mode produksi (`NEXT_PUBLIC_DEMO_MODE=false NEXT_PUBLIC_API_URL=http://127.0.0.1:3411`), `reuseExistingServer: false`.
  - `playwright.preview.config.ts`: testDir `tests/preview`, baseURL `http://127.0.0.1:3412`, mode demo, `contextOptions: { reducedMotion: 'reduce' }`, fallback executable `/usr/bin/google-chrome` bila `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` tidak diset.
  - `playwright.e2e.config.ts`: testDir `e2e`, webServer web :3412, API nyata :3413 dengan SQLite sementara, `REGISTRATION_OPEN=true`, tanpa SMTP; `globalSetup` menjalankan `prisma migrate deploy` pada database sementara dan membersihkan state di teardown.
- Port 3411, 3412, dan 3413 harus bebas sebelum menjalankan suite terkait (`reuseExistingServer: false`).
- Untuk Chromium lokal, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` ke binary Chromium yang tersedia. Di perangkat ini dipakai Chromium 1260; Firefox 1589 diuji dengan konfigurasi scratch di luar repo dan tidak ada di konfigurasi repo.
- Jangan menjalankan Playwright dan `next build` bersamaan karena keduanya menulis `apps/admin-web/.next`.
- Setelah typecheck atau build, `apps/admin-web/tsconfig.tsbuildinfo` dapat berubah dan file itu terlacak di git; pulihkan dengan `git restore apps/admin-web/tsconfig.tsbuildinfo` agar worktree bersih.

### 11.4 Build produksi dan demo

```bash
# Produksi (aktual)
NEXT_PUBLIC_API_URL=https://api.example.org NEXT_PUBLIC_SITE_URL=https://example.org npm run build

# Demo
NEXT_PUBLIC_DEMO_MODE=true NEXT_PUBLIC_API_URL=https://api.example.org NEXT_PUBLIC_SITE_URL=https://example.org npm run build
```

- Hasil ekspor statis ada di `apps/admin-web/out`. Untuk hanya frontend: `npm -w @rt-billing/admin-web run build`.
- Build lokal dengan API loopback diizinkan lewat `NEXT_PUBLIC_API_URL=http://127.0.0.1:3001 ALLOW_LOCAL_API=true npm run build` (khusus pengujian lokal, bukan produksi).
- Validasi origin di `next.config.js` tidak boleh dilemahkan. Mode demo tidak memerlukan origin API nyata.

### 11.5 Menyajikan ekspor statis lokal

```bash
python3 -m http.server 3412 --bind 127.0.0.1 --directory apps/admin-web/out
```

Hentikan server setelah pemeriksaan. Keberhasilan HTTP lokal bukan bukti deployment. Untuk mode demo, data tersimpan di `localStorage` profil browser dan origin tersebut, bertahan setelah logout, dan terlihat oleh pengguna berikutnya di profil yang sama; gunakan profil baru atau bersihkan penyimpanan situs untuk isolasi.

### 11.6 Acceptance dan preview aktual

- `npm run test:acceptance` membutuhkan Podman dan paket Python `playwright==1.57.0` di virtualenv (lihat `OPERATIONS.md`). Perintah ini belum dijalankan di perangkat ini karena Podman tidak tersedia.
- Preview aktual hanya boleh memakai database sintetis lokal (misalnya `DATABASE_URL=file:/absolute/disposable/path/synthetic.db`, lalu `DEMO_SEED=true DEMO_SEED_PASSWORD='<synthetic-password-min-12-chars>' npx prisma db seed` di `apps/api-server`). Jangan memakai data produksi atau kredensial nyata. Prosedur lengkap ada di `OPERATIONS.md`.

## 12. Perlindungan frontend untuk sesi backend (aturan wajib)

Sesi backend berikutnya **wajib** mematuhi aturan berikut:

1. **Mempertahankan baseline visual `f791fb0`**: identitas Modern Product-Led SaaS, token warna, tipografi, komponen, struktur landing, dan struktur dashboard yang disetujui tidak boleh diubah tanpa persetujuan pemilik.
2. **Tidak melakukan redesign frontend**: tidak ada redesign, penggantian design system, atau perubahan visual lain di luar perbaikan yang disetujui.
3. **Menjaga pemisahan mode demo dan aktual**: `NEXT_PUBLIC_DEMO_MODE`, alias `rtb-preview-dashboard`/`rtb-app-shell`, sufiks cache webpack, dan aturan bahwa mode demo tidak pernah memanggil `/api/v1` harus dipertahankan.
4. **Menjalankan pengujian regresi frontend setelah perubahan kontrak API**: typecheck, lint, unit, Playwright utama, Playwright preview, e2e onboarding, dan build kedua mode; tambah audit aksesibilitas/responsif dan regresi visual bila tampilan tersentuh.
5. **Mengintegrasikan fitur demo ke API aktual hanya setelah backend mendukungnya secara aman**: jangan mengaktifkan fitur demo (pembatalan, ubah tanggal, cicilan, tutup buku, laporan, kuitansi) ke mode aktual sebelum endpoint, aturan, audit, dan migrasinya disetujui serta diuji.
6. **Tidak mengorbankan aksesibilitas, performa, atau kualitas interaksi**: pertahankan hasil axe 0 pelanggaran, tanpa overflow 320 sampai 1440 px dan reflow 200%, CLS 0, serta perilaku keyboard/fokus/reduced motion yang sudah diverifikasi.

## 13. Titik awal yang disarankan untuk sesi backend

1. Baca PR #27 (`docs/backend-handoff`) beserta bagian handover backend di `PROGRESS.md`: status repository, aturan bisnis yang masih rancangan, penghalang rilis, dan urutan kerja. Bagian itu menunjuk laporan audit backend lokal di `/home/dnm/programme/rt-billing-design/audit-backend/`; salinan `docs/audit-backend/` ada di branch `origin/docs/handover-2026-12-31` (`7539409`). Jangan menyalin rincian temuan ke repo.
2. Baca PR #23 (`feat/p1-officer-workflow`) dan PR #25 (`docs/payment-rules`) untuk perubahan kontrak dan aturan yang akan datang, serta `docs/rancangan-kuitansi.md` dan `docs/rencana-kualitas-saas.md`.
3. Jalankan suite frontend sebelum mengubah kontrak untuk mendapatkan baseline: `npm test`, Playwright preview, typecheck, lint, dan build kedua mode. Catat hasilnya.
4. Setelah perubahan kontrak API, jalankan ulang suite yang sama, perbarui hook/tipe/`demoAdapter`/tes yang terdampak, dan jangan menimpa baseline visual tanpa persetujuan pemilik.
5. Perbarui `PROGRESS.md` dan dokumentasi terkait sebelum commit, lalu buka PR dengan bukti pengujian.

---

## Rujukan di repository

- `AGENTS.md`: aturan kerja agent dan ringkasan freeze frontend.
- `DESIGN.md`: identitas visual, palet, tipografi, komponen, motion.
- `technical_overview.md`: arsitektur, API, aturan bisnis, dan status frontend.
- `OPERATIONS.md`: setup sintetis, build, backup/restore, acceptance, release checklist.
- `PROGRESS.md`: riwayat keputusan dan bukti per tahap.
- `prd.md`, `rt-billing-mvp.md`: kebutuhan produk dan rencana MVP.
- `docs/rancangan-kuitansi.md`, `docs/rencana-kualitas-saas.md`, `docs/hak-akses.md` (branch PR #25), `docs/visi-saldo-kas.md` (branch PR #25).
- `docs/audit/2026-12-31-frontend-redesign/`: bukti visual baseline.
