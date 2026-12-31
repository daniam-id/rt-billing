// Data fiktif dan aturan bisnis prototipe Civic Ledger. Tanpa tampilan, supaya bisa diuji sendiri.
// Nomor rumah adalah teks bebas: tidak ada blok, jalan, atau denah yang diandaikan.
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const TODAY = '2026-12-30';
export const periodName = (p) => `${MONTHS[+p.slice(5) - 1]} ${p.slice(0, 4)}`;
export const periodShort = (p) => `${MONTHS[+p.slice(5) - 1].slice(0, 3)} ${p.slice(0, 4)}`;
export const nextPeriod = (p) => { const [y, m] = p.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; };
export const dateText = (d) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)} ${d.slice(0, 4)}`;
export const monthOf = (d) => d.slice(0, 7);
// Satu aturan jatuh tempo untuk semua layar: tanggal 10 bulan berikutnya.
export const dueDate = (p) => `${nextPeriod(p)}-10`;
// Pembanding nomor rumah: "05", "5", "gg melati 4", dan "Gg. Melati 4" adalah rumah yang sama.
export const sameKey = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\b0+(?=\d)/g, '');
export const nf = new Intl.NumberFormat('id-ID');
export const num = (n) => nf.format(n);
export const rp = (n) => (n < 0 ? '−Rp' : 'Rp') + nf.format(Math.abs(n));
export const natural = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });
export function terbilang(n) {
  const w = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const f = (x) => x < 12 ? w[x] : x < 20 ? `${f(x - 10)} belas` : x < 100 ? `${f(Math.floor(x / 10))} puluh ${f(x % 10)}` : x < 200 ? `seratus ${f(x - 100)}` : x < 1000 ? `${f(Math.floor(x / 100))} ratus ${f(x % 100)}` : x < 2000 ? `seribu ${f(x - 1000)}` : x < 1e6 ? `${f(Math.floor(x / 1000))} ribu ${f(x % 1000)}` : `${f(Math.floor(x / 1e6))} juta ${f(x % 1e6)}`;
  return `${f(n) || 'nol'} rupiah`.replace(/\s+/g, ' ').trim();
}
// Titik memisahkan ribuan, koma desimal. "55.000" adalah 55000, "55.00" ditolak.
export function parseRupiah(text) {
  const t = text.trim().replace(/^rp\s*/i, '');
  return /^(?:\d+|[1-9]\d{0,2}(?:\.\d{3})+)$/.test(t) ? Number(t.replace(/\./g, '')) : NaN;
}
// Meter boleh ditulis 1900 atau 1.900. Tampilan selalu mengulang pemakaian sebelum disimpan.
export const parseMeter = (t) => (/^(?:\d+|[1-9]\d{0,2}(?:\.\d{3})+)$/.test(t.trim()) ? Number(t.trim().replace(/\./g, '')) : NaN);
export const dateShort = (d) => (d.slice(0, 4) === TODAY.slice(0, 4) ? dateText(d).slice(0, -5) : dateText(d));

export const NAMES = 'Budi Santoso|Siti Aminah Rahmawati|Raden Mas Suryaningrat Kusumawardhana|Dewi Lestari|Ahmad Fauzi|Maria Goretti Simanjuntak|Hendra Wijaya|Nur Hasanah|I Gede Putu Arsana|Rina Marlina|Agus Salim Harahap|Yohanes Batubara|Sri Wahyuni|Teguh Prasetyo|Lina Kurniasih|Bambang Hermanto|Fitriani|Eko Nugroho|Ratna Sari Dewi|Joko Purnomo|Tan Mei Ling|Abdul Rahman|Wulan Ayu Pertiwi|Dedi Supriyadi|Martha Tandiono|Rudi Hartono|Endang Sulastri|Iwan Setiawan|Kartini Situmorang|Slamet Riyadi|Yuni Astuti|Ferry Gunawan|Halimah|Gilang Ramadhan|Nyoman Suartini|Darmawan Hadi|Sulistyowati|Irfan Maulana|Christina Wenas|Mulyono|Aisyah Putri Handayani|Rahmat Hidayat|Vera Oktaviani|Suparman|Indah Permatasari|Zainal Abidin|Tuti Alawiyah|Leo Pardede'.split('|');
export const LONG = ['Prof. Dr. Ir. Raden Ajeng Kusumaningtyas Wiryodiningrat, M.Sc.', 'Muhammad Abdurrahman Wahiduddin Al-Banjari Hasibuan'];

export class Ledger {
  constructor(kind = 'normal') {
    this.kind = kind; this.rt = { name: 'RT 05 / RW 02', place: 'Kampung Contoh', officer: 'Rina Marlina' };
    this.houses = []; this.dues = []; this.bills = []; this.receipts = []; this.last = 0; this.keys = new Map(); this.periods = []; this.closes = []; this.wait = null;
    if (kind === 'kosong') return;
    const big = kind === 'besar';
    this.dues = [{ id: 'kea', name: 'Keamanan', rate: big ? 150000 : 50000 }, { id: 'keb', name: 'Kebersihan', rate: big ? 75000 : 25000 }, { id: 'air', name: 'Air PDAM', rate: big ? 12500 : 3500, unit: 'm³' },
      ...(big ? [{ id: 'kas', name: 'Kas RT', rate: 20000 }, { id: 'sos', name: 'Dana sosial kematian', rate: 15000 }, { id: 'pos', name: 'Pembangunan pos ronda dan perbaikan gapura', rate: 1250000 }, { id: 'lam', name: 'Lampu jalan', rate: 10000 }, { id: 'pkk', name: 'PKK', rate: 5000 }] : [])].map((d) => ({ active: true, ...d }));
    const numbers = big ? Array.from({ length: 120 }, (_, i) => i < 90 ? String(i + 1) : i < 105 ? `Gg. Melati Dalam ${i - 89}` : `Blok C-${i - 104}`)
      : [...Array.from({ length: 36 }, (_, i) => String(i + 1)), '2A', '7A', '12A', '12B', '21A', 'Gg. Melati 1', 'Gg. Melati 2', 'Gg. Melati 3', 'Gg. Melati 4', 'Ruko 1', 'Ruko 2', 'Ruko 3'].sort(natural.compare);
    this.houses = numbers.map((no, i) => ({ id: `h${i}`, no, name: big && i % 29 === 7 ? LONG[i % 2] : NAMES[(i * (big ? 7 : 1)) % 48], phone: `0812-0000-${1000 + i}`, active: true }));
    this.periods = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
    const meter = this.houses.map((_, i) => 380 + i * 13), queue = [];
    this.periods.forEach((p, pi) => {
      const cur = pi === 5;
      this.houses.forEach((h, i) => {
        const bills = this.dues.map((d) => {
          const b = { id: `${p}:${h.id}:${d.id}`, h: h.id, p, d: d.id, due: d.name, rate: d.rate, unit: d.unit, open: null, close: null, amount: d.rate, paid: 0 };
          if (d.unit) {
            const unread = (cur && [13, 29, 30, 44].includes(i)) || (pi === 4 && i === 44);
            b.open = this.bills.find((x) => x.h === h.id && x.d === d.id && x.p === this.periods[pi - 1] && x.close === null) ? null : meter[i];
            // Rumah i=3 kosong sebulan: pemakaian nol, jadi tidak ada tagihan air.
            if (unread) b.amount = null; else { const use = cur && i === 3 ? 0 : 8 + ((i * 7 + pi * 3) % 17); b.close = b.open + use; meter[i] = b.close; b.amount = use * d.rate; }
          }
          this.bills.push(b); return b;
        });
        const day = [0, 3, 5, 2, 8, 0, 12, 4, 6, 0, 9, 15, 3, 0, 20, 7][(i * 5 + Math.floor(i / 16)) % 16];
        const pick = cur ? (i === 17 || !day ? [] : bills.filter((b) => b.amount && !(b.d === 'air' && i % 6 === 1)))
          : bills.filter((b) => b.amount && !((i === 5 && pi >= 3) || (i === 21 && pi === 4) || (i === 37 && pi === 4 && b.d === 'air') || (i === 2 && pi === 4)));
        if (pick.length) queue.push([`${p}-${String(cur ? day : 2 + ((i * 3 + pi) % 24)).padStart(2, '0')}`, h.id, pick]);
        // Rumah i=2 melunasi November bersama Desember: satu kuitansi, dua periode.
        if (cur && i === 2) queue[queue.length - 1][2] = [...this.bills.filter((b) => b.h === h.id && b.p === '2026-11'), ...pick];
        // Dua rumah sedang mencicil iuran keamanan.
        if (pi === 4 && i === 21) queue.push(['2026-12-09', h.id, [bills[0]], big ? 60000 : 30000]);
        if (cur && i === 17) queue.push(['2026-12-11', h.id, [bills[0]], big ? 50000 : 20000]);
      });
    });
    queue.sort((a, b) => a[0].localeCompare(b[0])).forEach(([on, h, bills, part]) => {
      if (on === '2026-12-05' && !this.sample) { this.sample = true; const wrong = this.houses.find((x) => x.no === (big ? '18' : '12A')); this.issue(wrong.id, this.bills.filter((b) => b.h === wrong.id && b.p === '2026-12' && b.d === 'keb').map((b) => [b, b.amount]), on, on); this.undo(this.last, 'Salah pilih rumah', on); }
      this.issue(h, bills.map((b) => [b, part || this.left(b)]), on, on);
    });
    // Juli sampai Oktober sudah ditutup. November masih terbuka.
    this.periods.slice(0, 4).forEach((p) => this.closes.push({ p, at: `${nextPeriod(p)}-05`, by: this.rt.officer, ...this.sheet(p) }));
  }
  // Bulan yang sedang ditagih: bulan kalender ini, bukan bulan terakhir yang dibuat.
  get period() { return this.periods.filter((p) => p <= monthOf(TODAY)).at(-1) || this.periods.at(-1); }
  get newest() { return this.periods.at(-1); }
  house(id) { return this.houses.find((h) => h.id === id); }
  billsOf(h, p) { return this.bills.filter((b) => b.h === h && (!p || b.p === p)); }
  receipt(no) { return this.receipts.find((r) => r.no === no); }
  isLate(b) { return TODAY > dueDate(b.p); }
  isAhead(b) { return b.p > monthOf(TODAY); }

  /* Satu tagihan. Sisa selalu dihitung, tidak disimpan. */
  left(b) { return b.amount === null ? null : b.amount - b.paid; }
  // meter: belum bisa dihitung. zero: Rp0, tidak ada tagihan dan tidak pernah "lunas".
  status(b) { return b.amount === null ? 'meter' : b.amount === 0 ? 'zero' : b.paid === b.amount ? 'paid' : b.paid ? 'part' : 'open'; }
  receiptsOf(b) { return this.receipts.filter((r) => !r.void && r.items.some((x) => x.bill === b.id)); }

  /* Tutup buku. Periode kas adalah bulan uang diterima, ditutup berurutan oleh admin, dan tidak dibuka lagi. */
  isClosed(m) { return this.closes.some((c) => c.p === m); }
  get closable() { const m = this.closes.length ? nextPeriod(this.closes.at(-1).p) : this.periods[0]; return m && m < monthOf(TODAY) ? m : null; }
  sheet(m) { const c = this.cash(m); return { total: c.total, n: c.n }; }
  closeBook(m) {
    if (this.wait) throw new Error('Masih ada pembayaran yang belum pasti tercatat. Periksa dahulu.');
    if (this.isClosed(m)) throw new Error(`Buku ${periodName(m)} sudah ditutup.`);
    if (m >= monthOf(TODAY)) throw new Error('Bulan berjalan belum bisa ditutup.');
    if (m !== this.closable) throw new Error(`Tutup buku ${periodName(this.closable)} dahulu.`);
    const c = { p: m, at: TODAY, by: this.rt.officer, ...this.sheet(m) }; this.closes.push(c); return c;
  }
  // Bulan pembukuan: bulan uang diterima bila masih terbuka, atau bulan berjalan bila sudah ditutup.
  booking(m) { return this.isClosed(m) ? monthOf(TODAY) : m; }
  dateError(on) {
    const d = new Date(`${on}T00:00:00Z`);
    if (!/^\d{4}-\d\d-\d\d$/.test(on) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== on) return 'Isi tanggal terima.';
    if (on > TODAY) return 'Tanggal terima tidak boleh setelah hari ini.';
    if (this.periods[0] && monthOf(on) < this.periods[0]) return `Tanggal terima paling awal ${periodName(this.periods[0])}.`;
    return '';
  }

  issue(h, rows, on, at, late = '') {
    const house = this.house(h), no = ++this.last;
    const r = { no, h, houseNo: house.no, name: house.name, on, at, booked: this.booking(monthOf(on)), late, by: this.rt.officer, dates: [], void: null,
      items: rows.map(([b, amount]) => ({ bill: b.id, due: b.due, p: b.p, amount, of: b.amount, left: this.left(b) - amount, note: b.unit ? `${num(b.open)} → ${num(b.close)}, ${num(b.close - b.open)} ${b.unit} × ${rp(b.rate)}` : '' })) };
    r.total = r.items.reduce((s, x) => s + x.amount, 0);
    rows.forEach(([b, amount]) => { b.paid += amount; }); this.receipts.push(r); return r;
  }
  // Semua atau tidak sama sekali. Kunci yang sama mengembalikan kuitansi yang sama. Tiap rincian: { id, amount, left }.
  pay(h, items, key, on = TODAY, late = '') {
    const body = JSON.stringify([h, items, on, late]), known = this.keys.get(key);
    if (known) { if (known.body !== body) throw new Error('Permintaan ini berbeda dari yang pertama. Periksa ulang kuitansinya.'); return { receipt: this.receipt(known.no), repeated: true }; }
    if (this.wait && this.wait.key !== key) throw new Error('Pembayaran sebelumnya belum pasti tercatat. Periksa dahulu.');
    const rows = this.verify(h, items, on, late), receipt = this.issue(h, rows, on, TODAY, late.trim()); this.keys.set(key, { body, no: receipt.no }); return { receipt, repeated: false };
  }
  verify(h, items, on, late) {
    if (!items.length) throw new Error('Pilih tagihan yang dibayar.');
    const bills = items.map((x) => this.bills.find((b) => b.id === x.id));
    if (new Set(items.map((x) => x.id)).size !== items.length || bills.some((b) => !b || b.h !== h)) throw new Error('Semua tagihan harus milik satu rumah.');
    const bad = this.dateError(on); if (bad) throw new Error(bad);
    if (this.isClosed(monthOf(on)) && late.trim().length < 5) throw new Error(`Buku ${periodName(monthOf(on))} sudah ditutup. Tulis mengapa uang ini terlambat dicatat.`);
    return bills.map((b, i) => {
      const { amount, left } = items[i], name = `${b.due} ${periodName(b.p)}`;
      if (b.amount === null) throw new Error(`Meter ${periodName(b.p)} belum diisi.`);
      if (b.amount === 0) throw new Error(`${name} Rp0, jadi tidak ada yang dibayar.`);
      if (this.left(b) === 0) throw new Error(`${name} sudah dibayar pada kuitansi No. ${noText(this.receiptsOf(b).at(-1).no)}. Jangan terima uang dua kali.`);
      if (this.left(b) !== left) throw new Error(`Sisa ${name} berubah menjadi ${rp(this.left(b))}. Belum ada yang dicatat. Periksa lagi dengan warga.`);
      if (!Number.isInteger(amount) || amount <= 0) throw new Error(`Tulis jumlah untuk ${name}.`);
      if (amount > left) throw new Error(`Jumlah untuk ${name} melebihi sisanya, ${rp(left)}.`);
      return [b, amount];
    });
  }
  // Pembayaran yang jawabannya hilang. Buku tidak berubah di layar mana pun sampai hasilnya diperiksa.
  lose(h, items, key, on, late, recorded) { const rows = this.verify(h, items, on, late); this.wait = { h, items, key, on, late, recorded, total: rows.reduce((s, x) => s + x[1], 0) }; }
  settle() { const w = this.wait; if (!w) return null; if (!w.recorded) { this.wait = null; return null; } const { receipt } = this.pay(w.h, w.items, w.key, w.on, w.late); this.wait = null; return receipt; }
  guard(h) { if (this.wait && this.wait.h === h) throw new Error('Pembayaran rumah ini belum pasti tercatat. Periksa dahulu.'); }

  void(no, reason) {
    const r = this.receipt(no); this.guard(r.h);
    if (reason.trim().length < 5) throw new Error('Tulis alasan pembatalan, minimal 5 huruf.');
    if (r.void) throw new Error('Kuitansi ini sudah dibatalkan.');
    this.undo(no, reason.trim(), TODAY);
  }
  undo(no, reason, at) { const r = this.receipt(no); r.void = { reason, at, by: this.rt.officer, booked: this.booking(r.booked) }; r.items.forEach((x) => { this.bills.find((b) => b.id === x.bill).paid -= x.amount; }); }
  // Tanggal boleh diperbaiki selama buku bulan lama dan bulan baru masih terbuka. Tanggal sebelumnya tetap tercatat.
  redate(no, on, reason) {
    const r = this.receipt(no), bad = this.dateError(on);
    if (r.void) throw new Error('Kuitansi ini sudah dibatalkan.'); if (bad) throw new Error(bad);
    if (on === r.on) throw new Error('Tanggalnya belum berubah.');
    const shut = [r.booked, monthOf(on)].find((m) => this.isClosed(m)); if (shut || r.late) throw new Error(`Buku ${periodName(shut || monthOf(r.on))} sudah ditutup, jadi tanggalnya tidak bisa diubah. Batalkan lalu tulis kuitansi baru.`);
    if (reason.trim().length < 5) throw new Error('Tulis alasan perubahan, minimal 5 huruf.');
    r.dates.push({ from: r.on, to: on, reason: reason.trim(), at: TODAY, by: this.rt.officer }); r.on = on; r.booked = monthOf(on);
  }

  prevMeter(b) { return this.bills.filter((x) => x.h === b.h && x.d === b.d && x.p < b.p).sort((x, y) => y.p.localeCompare(x.p))[0] || null; }
  meterNotes(b, open, close) {
    const prev = this.prevMeter(b), use = close - open, last = prev && prev.close !== null ? prev.close - prev.open : null, notes = [];
    if (prev && prev.close === null) notes.push(`Meter ${periodName(prev.p)} belum diisi. Isi dahulu supaya pemakaian tidak ditagih dua kali.`);
    else if (prev && open !== prev.close) notes.push(`Angka awal ${num(open)} tidak sama dengan angka akhir ${periodName(prev.p)}, yaitu ${num(prev.close)}.`);
    if (last !== null ? use > Math.max(30, last * 3) : use > 100) notes.push(`Pemakaian ${num(use)} ${b.unit} jauh di atas bulan lalu${last !== null ? ` (${num(last)})` : ''}.`);
    return notes;
  }
  saveMeter(id, open, close) {
    const b = this.bills.find((x) => x.id === id); this.guard(b.h);
    if (b.paid) throw new Error('Tagihan yang sudah dibayar, walau sebagian, tidak dapat diubah. Batalkan kuitansinya dahulu.');
    if (!Number.isInteger(open) || !Number.isInteger(close)) throw new Error('Isi angka bulat tanpa titik atau koma.');
    if (close < open) throw new Error('Angka akhir tidak boleh kurang dari angka awal.');
    if (close - open > 1000) throw new Error(`Pemakaian ${num(close - open)} ${b.unit} dalam sebulan tidak masuk akal untuk satu rumah. Periksa jumlah angkanya.`);
    Object.assign(b, { open, close, amount: (close - open) * b.rate });
    const next = this.bills.filter((x) => x.h === b.h && x.d === b.d && x.p > b.p).sort((x, y) => x.p.localeCompare(y.p))[0];
    if (next && next.close === null && !next.paid) next.open = close;
    return b;
  }
  // Koreksi angka yang sudah tersimpan: alasan wajib, angka lama tetap tercatat, bulan berikutnya ikut disesuaikan.
  fixMeter(id, open, close, reason) {
    const b = this.bills.find((x) => x.id === id), next = this.bills.filter((x) => x.h === b.h && x.d === b.d && x.p > b.p).sort((x, y) => x.p.localeCompare(y.p))[0], linked = next && next.open === b.close;
    if (reason.trim().length < 5) throw new Error('Tulis alasan perubahan, minimal 5 huruf.');
    if (open === b.open && close === b.close) throw new Error('Angkanya belum berubah.');
    if (linked && next.paid) throw new Error(`Meter ${periodName(next.p)} memakai angka ini dan sudah dibayar. Batalkan kuitansi No. ${noText(this.receiptsOf(next).at(-1).no)} dahulu.`);
    if (linked && next.close !== null && next.close < close) throw new Error(`Angka akhir ${periodName(next.p)} adalah ${num(next.close)}, lebih kecil dari angka ini.`);
    const old = { open: b.open, close: b.close, amount: b.amount, reason: reason.trim(), at: TODAY, by: this.rt.officer };
    this.saveMeter(id, open, close); (b.log ??= []).push(old);
    if (linked) { next.open = close; if (next.close !== null) next.amount = (next.close - close) * next.rate; }
    return b;
  }
  unread() { return this.bills.filter((b) => b.unit && b.amount === null && !this.isAhead(b)).sort((a, b) => natural.compare(this.house(a.h).no, this.house(b.h).no) || a.p.localeCompare(b.p)); }
  bill(house, p, due) {
    const prev = due.unit && this.bills.filter((x) => x.h === house.id && x.d === due.id && x.p < p).sort((x, y) => y.p.localeCompare(x.p))[0];
    return { id: `${p}:${house.id}:${due.id}`, h: house.id, p, d: due.id, due: due.name, rate: due.rate, unit: due.unit, open: prev ? prev.close : null, close: null, amount: due.unit ? null : due.rate, paid: 0 };
  }
  createPeriod(p) {
    const houses = this.houses.filter((h) => h.active), dues = this.dues.filter((d) => d.active && d.rate > 0);
    if (!houses.length || !dues.length) throw new Error('Tambahkan warga aktif dan minimal satu iuran bertarif dahulu.');
    if (p > nextPeriod(TODAY.slice(0, 7))) throw new Error(`Tagihan ${periodName(p)} baru bisa dibuat mulai ${periodName([...this.periods].at(-1))}.`);
    if (this.periods.includes(p)) throw new Error(`Tagihan ${periodName(p)} sudah dibuat.`);
    const made = houses.flatMap((h) => dues.map((d) => this.bill(h, p, d))); this.bills.push(...made); this.periods.push(p); return made.length;
  }
  // Hanya bulan terbaru yang belum disentuh boleh diurungkan.
  canUndo(p) { return p === this.newest && this.periods.length > 1 && this.bills.filter((b) => b.p === p).every((b) => !b.paid && b.close === null) && !this.receipts.some((r) => r.items.some((x) => x.p === p)); }
  undoPeriod(p) { if (!this.canUndo(p)) throw new Error(`${periodName(p)} sudah berisi meter atau pembayaran, jadi tidak bisa diurungkan.`); this.bills = this.bills.filter((b) => b.p !== p); this.periods = this.periods.filter((x) => x !== p); }
  unbilled() { const p = this.period; return p ? this.houses.filter((h) => h.active && this.periods.some((q) => q >= p && !this.bills.some((b) => b.h === h.id && b.p === q))) : []; }
  completePeriod() {
    const late = this.unbilled();
    this.periods.filter((p) => p >= this.period).forEach((p) => {
      const sample = [...new Map(this.bills.filter((b) => b.p === p).map((b) => [b.d, { id: b.d, name: b.due, rate: b.rate, unit: b.unit }])).values()];
      late.filter((h) => !this.bills.some((b) => b.h === h.id && b.p === p)).forEach((h) => this.bills.push(...sample.map((d) => this.bill(h, p, d))));
    });
    return late.length;
  }
  saveHouse(id, v) {
    const no = v.no.trim(), name = v.name.trim(), errors = {};
    if (!no) errors.no = 'Isi nomor atau alamat rumah.';
    else if (this.houses.some((h) => h.id !== id && sameKey(h.no) === sameKey(no))) { const h = this.houses.find((x) => x.id !== id && sameKey(x.no) === sameKey(no)); errors.no = `Rumah ${h.no} sudah terdaftar atas nama ${h.name}.`; }
    if (!name) errors.name = 'Isi nama kepala keluarga.';
    if (Object.keys(errors).length) return { errors };
    const data = { no, name, phone: v.phone.trim(), active: v.active };
    if (id) Object.assign(this.house(id), data); else { id = `n${Date.now()}`; this.houses.push({ id, ...data }); }
    this.houses.sort((a, b) => natural.compare(a.no, b.no)); return { id };
  }
  deleteHouse(id) {
    const house = this.house(id);
    if (!house) return false;
    if (this.bills.some((bill) => bill.h === id) || this.receipts.some((receipt) => receipt.h === id)) {
      throw new Error('Rumah dengan riwayat tagihan atau kuitansi tidak dapat dihapus. Nonaktifkan rumahnya.');
    }
    this.houses = this.houses.filter((item) => item.id !== id);
    return true;
  }
  saveDue(id, v) {
    const name = v.name.trim(), rate = parseRupiah(v.rate), errors = {};
    if (!name) errors.name = 'Isi nama iuran.'; else if (this.dues.some((d) => d.id !== id && d.name.toLowerCase() === name.toLowerCase())) errors.name = 'Nama iuran ini sudah ada.';
    if (Number.isNaN(rate)) errors.rate = 'Tulis tarif seperti 55.000. Titik untuk ribuan.'; else if (v.active && rate === 0) errors.rate = 'Isi tarif lebih dari 0 sebelum mengaktifkan.';
    if (Object.keys(errors).length) return { errors };
    if (id) Object.assign(this.dues.find((d) => d.id === id), { name, rate, active: v.active }); else this.dues.push({ id: `d${Date.now()}`, name, rate, unit: v.unit || undefined, active: v.active });
    return {};
  }
  // Ringkasan satu rumah, satu-satunya sumber status rumah. "due" adalah yang bisa ditagih sekarang, semua bulan sampai bulan ini.
  state(h, p = this.period) {
    const every = this.billsOf(h.id), all = every.filter((b) => !this.isAhead(b)), real = all.filter((b) => b.amount !== 0), open = real.filter((b) => this.left(b) !== 0), can = open.filter((b) => b.amount !== null), cur = real.filter((b) => b.p === p);
    const late = open.filter((b) => this.isLate(b)), sum = (l) => l.reduce((s, b) => s + (this.left(b) || 0), 0), paid = cur.reduce((s, b) => s + b.paid, 0), ahead = every.filter((b) => this.isAhead(b) && this.left(b) !== 0);
    const kind = this.wait?.h === h.id ? 'unsure' : !every.length ? 'none' : !real.length ? 'zero' : !open.length ? 'paid' : !can.length ? 'meter' : paid || open.some((b) => b.paid) ? 'part' : 'open';
    return { open, can, due: sum(can), ahead, late, lateDue: sum(late), meter: open.filter((b) => b.amount === null).length, of: cur.length, done: cur.filter((b) => this.left(b) === 0).length, paid, billed: cur.reduce((s, b) => s + (b.amount || 0), 0), kind };
  }
  before(p) { return this.houses.map((h) => { const l = this.billsOf(h.id).filter((b) => this.left(b) !== 0 && b.p < p); return { h, l, due: l.reduce((s, b) => s + (this.left(b) || 0), 0) }; }).filter((x) => x.l.length); }
  totals(p) {
    const l = this.bills.filter((b) => b.p === p), sum = (x, f) => x.reduce((s, b) => s + f(b), 0), amount = (b) => b.amount || 0, paid = (b) => b.paid, open = l.filter((b) => this.left(b) !== 0), real = l.filter((b) => b.amount !== 0);
    const ids = [...new Map(l.map((b) => [b.d, b.due]))], full = (x) => x.filter((b) => this.status(b) === 'paid').length;
    return { billed: sum(l, amount), got: sum(l, paid), left: sum(l, amount) - sum(l, paid), bills: real.length, paid: full(l), zero: l.length - real.length, houses: new Set(l.map((b) => b.h)).size, openHouses: new Set(open.map((b) => b.h)).size, meters: open.filter((b) => b.amount === null).length,
      dues: ids.map(([id, name]) => { const x = l.filter((b) => b.d === id), r = x.filter((b) => b.amount !== 0); return { id, name, billed: sum(x, amount), got: sum(x, paid), left: sum(x, amount) - sum(x, paid), n: full(r), of: r.length, unread: r.filter((b) => b.amount === null).length }; }) };
  }
  // Uang masuk menurut bulan pembukuan. Bulan yang sudah ditutup tidak pernah berubah oleh kejadian sesudahnya.
  cash(p) {
    const booked = this.receipts.filter((r) => r.booked === p), ok = booked.filter((r) => !r.void || r.void.booked !== p), fixes = this.receipts.filter((r) => r.void && r.void.booked === p && r.booked !== p), items = ok.flatMap((r) => r.items), sum = (l) => l.reduce((s, r) => s + r.total, 0);
    const by = (f) => [...items.reduce((m, x) => m.set(f(x), (m.get(f(x)) || 0) + x.amount), new Map())];
    const days = [...ok.reduce((m, r) => m.set(r.on, [...(m.get(r.on) || []), r]), new Map())].sort((a, b) => a[0].localeCompare(b[0])).map(([at, l]) => ({ at, n: l.length, total: sum(l) }));
    return { in: sum(ok), fix: sum(fixes), total: sum(ok) - sum(fixes), n: ok.length, voided: booked.length - ok.length, fixes, late: ok.filter((r) => r.late), periods: by((x) => x.p).sort((a, b) => a[0].localeCompare(b[0])), days, receipts: booked };
  }
  arrears() { return this.houses.map((h) => ({ h, s: this.state(h) })).filter((x) => x.s.late.length); }
  // Syarat konsistensi dari rancangan-kuitansi.md. Dipakai tes, bukan tampilan.
  check() {
    const sum = (l, k) => l.reduce((s, x) => s + x[k], 0), ok = this.receipts.filter((r) => !r.void), got = new Map(); ok.forEach((r) => r.items.forEach((x) => got.set(x.bill, (got.get(x.bill) || 0) + x.amount)));
    const months = [...new Set(this.receipts.flatMap((r) => [r.booked, r.void?.booked]).filter(Boolean))];
    return this.bills.every((b) => b.paid === (got.get(b.id) || 0) && b.paid >= 0 && b.paid <= (b.amount || 0) && (this.status(b) !== 'paid' || (b.amount > 0 && b.paid === b.amount)))
      && this.receipts.every((r, i) => r.no === i + 1 && r.total > 0 && r.total === sum(r.items, 'amount') && r.items.every((x) => x.amount > 0))
      && months.reduce((s, m) => s + this.cash(m).total, 0) === sum(ok, 'total')
      && this.closes.every((c) => { const x = this.sheet(c.p); return x.total === c.total && x.n === c.n; });
  }
}
export const noText = (n) => String(n).padStart(4, '0');


let activeLedger = new Ledger('normal');
let loadedKind = null;
const KEPT = ['houses', 'dues', 'bills', 'receipts', 'last', 'periods', 'closes', 'wait', 'rt', 'sample'];

export function getPreviewLedger() { return activeLedger; }

export function initializePreviewLedger(kind = 'normal') {
  const safeKind = ['besar', 'kosong'].includes(kind) ? kind : 'normal';
  if (loadedKind === safeKind) return activeLedger;
  activeLedger = new Ledger(safeKind);
  loadedKind = safeKind;
  if (typeof window === 'undefined') return activeLedger;
  const key = `rtb1:${safeKind}`;
  try {
    const saved = JSON.parse(window.localStorage.getItem(key));
    if (saved) Object.assign(activeLedger, saved, { keys: new Map(saved.keys) });
  } catch {
    window.localStorage.removeItem(key);
  }
  return activeLedger;
}

export function savePreviewLedger(ledger = activeLedger) {
  if (typeof window === 'undefined') return;
  try {
    const state = Object.fromEntries(KEPT.map((key) => [key, ledger[key]]));
    window.localStorage.setItem(`rtb1:${ledger.kind}`, JSON.stringify({ ...state, keys: [...ledger.keys] }));
  } catch { /* Demo tetap berjalan di memori bila penyimpanan browser penuh atau dimatikan. */ }
}

export function resetPreviewLedger(kind = activeLedger.kind) {
  const safeKind = ['besar', 'kosong'].includes(kind) ? kind : 'normal';
  activeLedger = new Ledger(safeKind);
  loadedKind = safeKind;
  if (typeof window !== 'undefined') window.localStorage.removeItem(`rtb1:${safeKind}`);
  return activeLedger;
}
