# Workflow engineering dengan GitHub — bentuk yang bagus, dan posisi repo ini

Ditulis 12 Desember 2026. Berdasarkan riset praktik 2026 (DORA, GitHub Docs,
panduan tim kecil) dan pemeriksaan langsung `daniam-id/rt-billing`.

---

## 1. Intinya satu kalimat

Yang menentukan kualitas bukan model branching, tapi tiga hal: **satu branch
panjang umur (`main`) yang selalu bisa di-deploy, PR sebagai unit kerja, dan CI
sebagai gerbang yang tidak bisa dilewati.** Model branching cuma konsekuensi
dari ketiganya.

Kebalikannya juga benar dan sering terjadi: tim dengan branch rapi tapi tanpa CI
dan tanpa proteksi `main` tidak punya workflow, cuma punya tata krama git.

---

## 2. Tiga model, dan cara memilihnya

| | branch panjang umur | kapan integrasi | habitat |
|---|---|---|---|
| GitFlow | `main` + `develop` + release/hotfix | saat rilis | software versi bernomor, banyak versi didukung |
| GitHub Flow | `main` saja | per PR merge | web app, SaaS, API, tool internal |
| Trunk-based | trunk saja | minimal harian | CD dengan test automation kuat |

Pemilihnya satu pertanyaan: **berapa versi yang hidup bersamaan?**

Satu → GitHub Flow. Lebih dari satu → GitFlow. RT-Billing satu versi, deploy
sendiri, tanpa kontrak rilis ke pelanggan. GitFlow tidak relevan di sini: dia
memecahkan masalah yang tidak dimiliki produk ini, dan biayanya nyata — branch
`develop` yang jadi tempat kerja kedua, release branch yang harus di-rebase
manual, hotfix yang harus di-cherry-pick ke dua jalur.

Yang penting dipahami: **GitHub Flow dan trunk-based bukan dua model berbeda.**
Keduanya main-only; bedanya disiplin umur branch. GitHub Flow dengan branch yang
hidup berjam-jam *adalah* trunk-based. GitHub Flow dengan branch yang hidup
berminggu-minggu adalah feature branch panjang dengan langkah tambahan.

---

## 3. Angka yang membedakan "bagus" dari "kelihatan bagus"

Ini yang diukur DORA, dan semuanya bisa diperiksa sendiri tanpa tooling:

| metrik | target | artinya kalau meleset |
|---|---|---|
| branch aktif di repo | ≤ 3 | kerja menumpuk, integrasi ditunda |
| umur branch | < 24 jam (batas toleransi 2 hari) | PR makin besar, konflik makin mahal, review jadi formalitas |
| frekuensi merge ke trunk | ≥ 1× per hari | `main` tidak lagi mewakili kenyataan |
| ukuran PR | < ~400 baris | tidak ada yang benar-benar membaca |
| `main` bisa di-deploy | selalu | rilis jadi acara, bukan kebiasaan |

Di atas dua hari, panduan trunk-based menyebut branch sudah berisiko menjadi
long-lived feature branch. Bukan karena git-nya bermasalah, tapi karena
integrasinya ditunda dan biaya penyelesaiannya naik terus.

---

## 4. Loop kanonik, dan apa yang dibeli tiap langkah

```
branch baru  →  commit kecil  →  push  →  PR  →  CI hijau  →  squash merge  →  hapus branch
```

- **Branch deskriptif.** Membeli: orang lain (dan agent) tahu sedang dikerjakan
  apa tanpa membuka PR.
- **Commit kecil dengan pesan yang menjelaskan kenapa.** Membeli: `git blame`
  berguna. Commit yang bilang *apa* hanya mengulang diff.
- **PR.** Membeli dua hal sekaligus: gerbang otomatis (CI) dan catatan *mengapa*
  perubahan ini ada — tautan ke ticket, apa yang dicoba, apa yang gagal. Ini
  bagian yang paling sering dianggap formalitas, padahal inilah yang dibaca
  enam bulan kemudian.
- **CI hijau sebagai syarat merge.** Membeli: `main` tidak pernah merah. Tanpa
  ini, CI hanya pelaporan setelah kerusakan terjadi.
- **Squash merge + linear history.** Membeli: satu PR = satu commit di `main`,
  revert jadi satu operasi, history bisa dibaca dari atas ke bawah.
- **Hapus branch.** Membeli: repo tidak jadi kuburan branch mati.

Satu aturan yang tidak boleh dilanggar: **jangan force-push ke branch bersama,
revert ke depan.** History yang bisa ditulis ulang bukan audit log.

---

## 5. Empat lapis pertahanan, dan urutan pemasangannya

Banyak orang memasang ini dalam urutan yang salah, lalu menyimpulkan gate-nya
"bikin ribet".

1. **CI yang lulus di `main`** — prasyarat, bukan lapis. Kalau `main` sudah merah,
   memasang gate hanya membekukan repo.
2. **Ruleset "protect"**: tolak force-push, tolak hapus branch. Tidak ada bypass,
   termasuk admin. Ini lapis yang melindungi dari kerusakan tak terbalikkan.
3. **Ruleset "check"**: wajib PR, wajib status check, linear history. Di sini
   bypass admin masih masuk akal — kadang kamu perlu menyelamatkan repo saat CI
   sendiri rusak.
4. **Review manusia** — opsional pada repo satu orang. Wajib approval di repo
   solo berarti menyetujui PR sendiri: ritual tanpa isi.

Satu detail yang sering salah: **check yang diwajibkan harus pernah jalan dulu**
di repo itu, karena ruleset merujuk nama check yang sudah ada. Praktiknya:
push branch CI, buka PR, lihat check muncul, baru pasang ruleset.

Dan satu jebakan: bypass admin membatalkan gate. Kalau agent berjalan dengan
kredensial pemilik repo, "admin boleh bypass" berarti agent juga boleh. Gate yang
bisa dilewati oleh satu-satunya aktor di repo bukan gate.

---

## 6. Yang berubah ketika yang membuka PR adalah agent

Agent tidak mengubah jawaban di atas; dia menaikkan taruhan. Satu agent bisa
membuka lima branch sebelum makan siang, dan dia tidak pernah lelah menulis PR —
tapi juga tidak pernah bisa dipercaya soal "sudah saya tes".

Empat penyesuaian:

- **Titik kontrol pindah ke merge, bukan commit.** Agent boleh commit, push,
  buka PR. Manusia yang merge.
- **CI adalah satu-satunya bukti.** "Agent bilang build lulus" bukan evidence.
  Yang dihitung: check hijau, artefak yang bisa dibuka, commit yang bisa
  diperiksa.
- **Satu worktree per sesi.** Ini sudah dilakukan Paperclip: tiap ticket punya
  worktree terisolasi, jadi dua agent tidak saling menimpa file kerja.
- **Branch tetap harus pendek.** Kalau satu ticket butuh 210 menit kerja aktif
  dan dipotong timeout 30 menit per admission, hasilnya branch hidup berhari-hari
  dan menumpuk. Itu sinyal ticket-nya terlalu besar — bukan sinyal branch-nya
  perlu umur panjang.

---

## 7. Kondisi repo ini

Diperiksa langsung pada 12 Desember 2026:

| elemen | status |
|---|---|
| branch per ticket (`DAN-xx-…`) | ada, 9 branch lokal |
| commit + auto-push tiap 5 menit | ada (timer `paperclip-github-sync`) |
| pull request | **nol sepanjang repo** |
| CI (`.github/workflows`) | **tidak ada** |
| proteksi `main` | **tidak ada** (`rulesets: []`, `Branch not protected`) |
| `main` | **`b4178fd`, sejak 9 Desember** |
| repo | publik |

Dua temuan yang perlu dicatat:

**`main` tidak bisa build.** Diuji di clone bersih:

```
npm ci                 OK
npx prisma generate    OK
admin-web typecheck    OK, build OK
api-server typecheck   FAIL  error TS6059
api-server build       FAIL  error TS6059
```

Penyebabnya `apps/api-server/tsconfig.json`: `rootDir: "./src"` sementara
`include` memuat `prisma/**/*`, jadi `prisma/seed.ts` di luar rootDir. Perbaikannya
sudah ada di branch ticket, dua commit di depan `main`:

```
b4178fd (main) → 0378144 → beb55a6      rootDir "." + include tests/**/*
```

Artinya `main` tertinggal dari perbaikan yang sudah dibuat, dan siapa pun yang
clone repo ini mendapat kode yang gagal build.

**Tidak ada yang mencegah agent menulis ke `main`.** Branch itu tidak
terproteksi, dan auto-push mengirim semua branch lokal. Satu `git push origin
main` dari worktree mana pun akan mendarat.

---

## 8. Bentuk yang dituju

```
ticket DAN-xx
   │
   ├─ branch DAN-xx-…            worktree terisolasi (sudah ada)
   ├─ commit kecil                (sudah ada)
   ├─ push                        (sudah otomatis, ≤5 menit)
   ├─ PR                          ← belum ada
   ├─ CI: typecheck + build       ← belum ada
   ├─ required check "verify"     ← belum ada
   ├─ squash merge oleh manusia   ← belum ada
   └─ branch dihapus              ← belum ada
        │
        └─ main  →  selalu buildable, selalu = versi yang diterima
```

Yang perlu ditegaskan: **`main` bergerak otomatis bukan tujuannya.** Tujuannya
setiap perubahan punya PR dengan CI hijau, sehingga `main` selalu sama dengan
versi yang kamu terima. Timer yang menulis ke `main` tanpa gate hanya
memindahkan masalah, bukan menyelesaikannya.

---

## 9. Keputusan yang diambil, dan alasannya

| keputusan | alasan |
|---|---|
| GitHub Flow, bukan GitFlow | satu versi live, tanpa kontrak rilis |
| fast-forward `main` ke `beb55a6` sebelum memasang gate | memasang gate di atas `main` merah = PR pertama diblok, kerja makin jauh dari `main` |
| `lint` tidak masuk CI tahap pertama | `api-server` lint = `echo 'lint not configured'`; `admin-web` pakai `next lint` tanpa config ESLint (prompt interaktif di CI) |
| `required_approving_review_count: 0` | repo satu orang; approval sendiri tidak menambah informasi |
| ruleset tanpa `bypass_actors` | agent berjalan dengan kredensial pemilik; bypass = tidak ada gate |
| squash + linear history | satu PR satu commit; revert satu operasi |
| `main` dikecualikan dari auto-push | `main` hanya lewat merge PR |
| repo tetap publik untuk sekarang | auto-push sudah menerbitkan commit; mengubah visibility bukan prasyarat gate, tapi langkah terpisah |

---

## 10. Kalau diterapkan, urutannya

Ringkas; detail perintah tidak dimuat di sini.

1. `main` di-fast-forward ke `beb55a6` (2 commit, tanpa merge commit).
2. Workflow CI (job `verify`: `npm ci` → `prisma generate` → `typecheck` →
   `build`) di branch terpisah, lalu PR.
3. Tunggu `verify` hijau. Kalau merah, perbaiki penyebabnya — jangan turunkan
   gate.
4. Squash merge. Ini PR pertama repo dan commit pertama lewat PR.
5. Dua ruleset: protect (tanpa bypass) dan check (`verify`, wajib PR).
6. Auto-push melewati `main`.
7. Verifikasi: push langsung ke `main` harus ditolak; merge sebelum check harus
   gagal; `gh pr checks` hijau.

Prasyarat pemasangan ruleset check: nama `verify` harus sudah pernah muncul di
repo, karena ruleset merujuk check yang sudah ada.

---

## 11. Yang belum, dan urutannya

| # | pekerjaan | kenapa ditunda |
|---|---|---|
| 1 | lint sungguhan (eslint di `admin-web`, ganti `echo` di `api-server`) | butuh config dulu; memasang sekarang = CI merah |
| 2 | kontrak agent: buka PR, jangan merge, jangan push `main`, jangan force | brief ticket sekarang justru melarang PR, itu yang membuat `main` beku |
| 3 | repo private | auto-push menerbitkan commit ke publik ≤5 menit; push tetap jalan setelah private |
| 4 | hubungkan `main` ke deploy | merge = rilis, bukan sekadar commit |
| 5 | Dependabot, secret scanning | berguna setelah CI stabil |

---

## 12. Rujukan

- Ajay Kumar, *Git Branching Strategies 2026* — https://www.ajayk.sh/blog/git-branching-strategies-trunk-based-2026/
- fenbs.ai, *Git Branching Strategy for Small Teams (and AI Agents)* — https://fenbs.ai/blog/git-branching-strategy
- Lee Foropoulos, *GitHub Repo Setup for Solo Developers* — https://foropoulosnow.com/blog/posts/github-repo-setup-solo-developer-guide.html
- GitHub Docs, *Available rules for rulesets* — https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- GitHub REST API, *Repository rules* — https://docs.github.com/en/rest/repos/rules
- AWS Prescriptive Guidance, *Git branching strategies* — https://docs.aws.amazon.com/prescriptive-guidance/latest/choosing-git-branch-approach/git-branching-strategies.html

---

## Lampiran — instruksi siap tempel

Blok di bawah ini yang dipakai kalau mau mengeksekusi (§10). Copy apa adanya ke
agent. Isinya sengaja operasional: konteks yang sudah terbukti, urutan, batasan,
dan bukti yang harus dikembalikan.

````text
Terapkan 3 prioritas GitHub untuk repo daniam-id/rt-billing, dengan
urutan: hijaukan main dulu, baru gate. Kerjakan sampai terverifikasi,
jangan berhenti di rencana.

Konteks yang sudah terbukti:
- main b4178fd gagal typecheck+build di apps/api-server (TS6059,
  prisma/seed.ts di luar rootDir src). Fix sudah ada di 0378144+beb55a6.
- beb55a6 adalah turunan langsung main (2 commit, fast-forward).
- Lockfile npm ci sudah sinkron; admin-web typecheck+build lulus.

Langkah:
1. Fast-forward main ke beb55a6. Push biasa, JANGAN force. main belum
   terproteksi jadi ini legal. Jangan sentuh branch DAN-48 (ada run aktif).
2. Buat branch ci/gate-main dari main hasil langkah 1. Tambahkan
   .github/workflows/ci.yml:
   - trigger: pull_request + push ke main
   - job name: verify, ubuntu-latest, timeout 20 menit
   - steps: checkout, setup-node 20 + cache npm, npm ci,
     npx prisma generate (working-directory apps/api-server),
     npm run typecheck, npm run build
   - permissions: contents read; concurrency cancel-in-progress
   - JANGAN jalankan lint (api-server lint masih echo, admin-web belum
     punya config eslint)
3. Push branch itu, buka PR, tunggu CI hijau. Kalau merah, perbaiki
   penyebabnya, jangan turunkan gate-nya.
4. Setelah CI hijau, merge PR dengan squash.
5. Baru aktifkan dua ruleset di main, tanpa bypass untuk siapa pun:
   - "Protect main": block force push + block deletion
   - "Check main": require pull request sebelum merge, required status
     check = verify, linear history (squash/rebase saja)
6. Ubah /home/dnm/.paperclip/bin/github-sync.sh supaya melewati branch
   main (main hanya maju lewat PR-merge), biar log tidak spam FAILED
   tiap 5 menit.
7. Verifikasi dan laporkan buktinya:
   - gh api repos/.../rulesets -> dua ruleset aktif
   - push langsung ke main dari clone bersih -> HARUS ditolak, tempel
     pesan errornya
   - gh pr checks pada PR uji -> verify hijau
   - git -C repo log --oneline -1 main

Batasan:
- jangan force-push, jangan hapus branch, jangan ubah kode aplikasi
  selain yang diperlukan agar CI hijau
- jangan sentuh worktree DAN-48 atau branch ticket lain
- jangan restart paperclip (run aktif)
- repo publik: jangan tambahkan secret/token ke file mana pun

Rollback: ruleset dihapus lewat API, workflow dihapus lewat PR; main
bisa dikembalikan ke b4178fd karena fast-forward, bukan rewrite.
````
