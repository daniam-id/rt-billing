'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import htm from 'htm';
import Lenis from 'lenis';
import {
  dateShort, dateText, getPreviewLedger, initializePreviewLedger, monthOf, MONTHS, nextPeriod, noText, num, parseMeter, parseRupiah, periodName, periodShort, resetPreviewLedger, rp, sameKey, savePreviewLedger, TODAY, terbilang,
} from './ledger';

const html = htm.bind(React.createElement);
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Perilaku bersama semua tampilan: status, pencarian, antrean, dan mesin pembayaran.
// Tampilan hanya menggambar. Tidak ada tampilan yang boleh menyimpulkan status sendiri.
// ?data=normal|besar|kosong memilih data. ?uji=putus|gagal|bentrok menyimulasikan satu gangguan pada pembayaran pertama.
// putus: tercatat tetapi jawabannya hilang. gagal: jawabannya hilang dan memang tidak tercatat.
const params = new URLSearchParams(typeof window === 'undefined' ? '' : (window.__uji ?? window.location.search));
let L = getPreviewLedger();
let trouble = params.get('uji'), root = () => {};
const bump = () => root();
const go = (h) => { location.hash = h; };
const mem = { form: {}, draft: {}, drafts: {}, q: '', f: 'todo', sort: 'no', rq: '', rf: 'all', wq: '', wf: 'all', p: null, mode: 'bill' };
const plural = (n, w) => `${num(n)} ${w}`;

// Ketukan kedua dari ketuk ganda tidak boleh mengenai layar di balik dialog yang baru tertutup.
let shut = 0;
if (typeof window !== 'undefined') window.addEventListener('click', (e) => { if (e.detail > 0 && Date.now() - shut < 350) { e.preventDefault(); e.stopPropagation(); } }, true);

/* Status: satu kata untuk satu keadaan, di semua layar */
const BILL_TEXT = { meter: 'Menunggu meter', zero: 'Tidak ada tagihan', paid: 'Lunas', part: 'Dibayar sebagian', open: 'Belum dibayar' };
const lateMonths = (s) => [...new Set(s.late.map((b) => periodShort(b.p).slice(0, 3)))].join(', ');
function houseStatus(h, s = L.state(h)) {
  if (s.kind === 'unsure') return { kind: 'unsure', text: 'Belum pasti tercatat' };
  if (mem.sending === h.id) return { kind: 'sending', text: 'Sedang dicatat' };
  if (s.kind === 'none' || s.kind === 'zero') return { kind: s.kind, text: s.kind === 'zero' ? 'Tidak ada tagihan' : 'Belum dibuatkan tagihan' };
  if (s.late.length) return { kind: 'late', text: `Tunggakan ${lateMonths(s)}` };
  if (s.kind === 'part') return { kind: 'part', text: `Dibayar ${rp(s.paid)}`, share: s.paid / (s.billed || 1) };
  return { kind: s.kind, text: BILL_TEXT[s.kind] };
}

/* Pencarian dan antrean */
// Semua kata harus cocok, urutan bebas. Huruf ganda disamakan (goreti = Goretti) dan telepon dicari dari angkanya saja.
const plain = (t) => t.toLowerCase().replace(/([a-z])\1+/g, '$1');
const match = (words, q) => { const text = words.toLowerCase(), loose = plain(text); return q.toLowerCase().trim().split(/\s+/).every((w) => text.includes(w) || (plain(w).length > 3 && loose.includes(plain(w)))); };
// Angka pendek pada kuitansi berarti nomor rumah persis; tiga angka atau lebih berarti nomor kuitansi.
const hitSlip = (r, q) => { const t = q.trim(); return /^\d{1,2}$/.test(t) ? r.houseNo === t : /^\d{3,}$/.test(t) ? noText(r.no).includes(t) : match(`${noText(r.no)} rumah ${r.houseNo} ${r.name}`, q); };
const hit = (h, q) => { const digits = q.replace(/[\s-]/g, ''); return match(`rumah ${h.no} ${h.name}`, q) || (/^\d{4,}$/.test(digits) && h.phone.replace(/\D/g, '').includes(digits)); };
const FILTERS = [['todo', 'Perlu ditagih', (s) => s.can.length > 0], ['late', 'Tunggakan', (s) => s.late.length > 0], ['meter', 'Meter kosong', (s) => s.meter > 0], ['paid', 'Lunas', (s) => s.kind === 'paid'], ['all', 'Semua', () => true]];
const exact = (h) => sameKey(h.no) === sameKey(mem.q.replace(/^\s*rumah\s+/i, ''));
function queue() { const f = FILTERS.find((x) => x[0] === mem.f)[2], r = L.houses.map((h) => ({ h, s: L.state(h) })).filter((x) => (mem.q.trim() ? hit(x.h, mem.q) : f(x.s))); if (mem.q.trim()) return r.sort((a, b) => exact(b.h) - exact(a.h)); return mem.sort === 'due' ? r.sort((a, b) => b.s.due - a.s.due) : r; }
function nextHouse(id) { const l = L.houses.filter((h) => h.id === id || (L.state(h).can.length && L.state(h).kind !== 'unsure')), i = l.findIndex((h) => h.id === id); return [...l.slice(i + 1), ...l.slice(0, i)][0]; }
const COUNT = { todo: (l) => `${plural(l.length, 'rumah')} bisa ditagih, semua bulan ${rp(l.reduce((s, x) => s + x.s.due, 0))}`, late: (l) => `${plural(l.length, 'rumah')}, tunggakan ${rp(l.reduce((s, x) => s + x.s.lateDue, 0))}`, meter: (l) => `${plural(l.length, 'rumah')}, ${l.reduce((s, x) => s + x.s.meter, 0)} meter belum diisi`, paid: (l) => `${plural(l.length, 'rumah')} lunas untuk semua bulan`, all: (l) => plural(l.length, 'rumah') };

/* Tanggal Indonesia. Tiga pilihan, tanpa input type=date yang formatnya mengikuti bahasa browser. */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const tanggalPanjang = (d) => `${HARI[new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${+d.slice(8)} ${periodName(d.slice(0, 7))}`;
const awalBuku = () => `${L.periods[0] || monthOf(TODAY)}-01`;
// Hanya menawarkan tanggal yang boleh: dari awal buku sampai hari ini. Tanggal 31 menyesuaikan saat bulannya lebih pendek.
function PilihTanggal({ on, awal = awalBuku(), akhir = TODAY, kunci, onUbah, cls, id = 'tgl' }) {
  const [y, m, d] = on.split('-').map(Number), [ay, am] = awal.split('-').map(Number), [zy, zm, zd] = akhir.split('-').map(Number), pad = (n) => String(n).padStart(2, '0'), urut = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const mau = useRef(d); // tanggal yang dipilih orangnya, supaya 31 tidak hilang setelah lewat bulan pendek
  const bulan = (yy) => [yy === ay ? am : 1, yy === zy ? zm : 12], hari = (yy, mm) => (yy === zy && mm === zm ? zd : new Date(Date.UTC(yy, mm, 0)).getUTCDate());
  const set = (yy, mm, dd) => { const [lo, hi] = bulan(yy), x = Math.min(hi, Math.max(lo, mm)); onUbah(`${yy}-${pad(x)}-${pad(Math.min(dd, hari(yy, x)))}`); };
  const pilih = (k, nama, now, l, f) => html`<label><span className="sr">${nama}</span><select className=${cls} id=${`${id}-${k}`} disabled=${kunci} onChange=${(e) => f(+e.target.value)}>${l.map((v) => html`<option key=${v} value=${v} selected=${v === now}>${k === 'bulan' ? MONTHS[v - 1] : v}</option>`)}</select></label>`;
  return html`<fieldset className="pilih-tanggal"><legend className="sr">Tanggal uang diterima</legend>${pilih('hari', 'Tanggal', d, urut(1, hari(y, m)), (v) => { mau.current = v; set(y, m, v); })}${pilih('bulan', 'Bulan', m, urut(...bulan(y)), (v) => set(y, v, mau.current))}${pilih('tahun', 'Tahun', y, urut(ay, zy), (v) => set(v, m, mau.current))}</fieldset>`;
}

/* Pembayaran */
// Tombol uang baru aktif setelah layar periksa sempat dibaca, dan hanya berjalan sekali.
function useArmed(ms = 600) { const [on, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), ms); return () => clearTimeout(t); }, [ms]); return on; }
const billNote = (b) => (b.unit ? `${num(b.open)} → ${num(b.close)}, ${num(b.close - b.open)} ${b.unit} × ${rp(b.rate)}` : '');
// Keadaan pengisian satu rumah. Tersimpan di luar komponen, jadi tidak hilang saat berpindah layar.
function payOf(h) {
  const s = L.state(h), d = mem.draft[h.id] ??= { pick: {}, amt: {}, on: TODAY, late: '', key: `${h.id}-${Date.now()}-${Math.random()}` };
  const able = [...s.can, ...s.ahead.filter((b) => b.amount)], picked = (b) => d.pick[b.id] ?? !L.isAhead(b), split = (b) => d.amt[b.id] !== undefined;
  const value = (b) => (split(b) ? parseRupiah(d.amt[b.id]) : L.left(b)), problem = (b) => (!picked(b) || !split(b) ? '' : !value(b) ? 'Tulis jumlah seperti 30.000.' : value(b) > L.left(b) ? `Paling banyak ${rp(L.left(b))}.` : '');
  const chosen = able.filter(picked), good = chosen.filter((b) => !problem(b)), total = good.reduce((a, b) => a + value(b), 0), month = monthOf(d.on), dateBad = L.dateError(d.on), shut = !dateBad && L.isClosed(month);
  const rest = [...s.open, ...s.ahead.filter((b) => picked(b))].map((b) => ({ b, left: b.amount === null ? null : L.left(b) - (chosen.includes(b) && !problem(b) ? value(b) : 0) })).filter((x) => x.left !== 0);
  const set = (f) => { f(d); bump(); };
  return { h, s, d, able, picked, split, value, problem, chosen, total, dateBad, shut, rest, periods: [...new Set([...s.open, ...able].map((b) => b.p))].sort(),
    ready: chosen.length > 0 && good.length === chosen.length && L.wait?.h !== h.id, was: (b) => (mem.was?.[b.id] !== undefined && mem.was[b.id] !== L.left(b) ? mem.was[b.id] : null),
    toggle: (b) => set(() => { d.pick[b.id] = !picked(b); if (!d.pick[b.id]) delete d.amt[b.id]; }), pickOnly: (f) => set(() => able.forEach((b) => { d.pick[b.id] = f(b); if (!f(b)) delete d.amt[b.id]; })),
    openSplit: (b) => set(() => { d.pick[b.id] = true; d.amt[b.id] = ''; }), closeSplit: (b) => set(() => { delete d.amt[b.id]; }), write: (b, t) => set(() => { d.amt[b.id] = t; }), setOn: (on) => set(() => { d.on = on; }), setLate: (t) => set(() => { d.late = t; }),
    // Membagi uang ke tagihan tertua dahulu. Mengembalikan kelebihannya.
    allocate: (cash) => { let n = cash; set(() => able.filter((b) => !L.isAhead(b)).sort((x, y) => x.p.localeCompare(y.p)).forEach((b) => { const x = Math.min(n, L.left(b)); n -= x; d.pick[b.id] = x > 0; if (x > 0 && x < L.left(b)) d.amt[b.id] = num(x); else delete d.amt[b.id]; })); return n; },
    items: () => good.map((b) => ({ id: b.id, amount: value(b), left: L.left(b) })),
    draft: () => ({ name: h.name, houseNo: h.no, on: d.on, total, items: good.map((b) => ({ bill: b.id, due: b.due, p: b.p, amount: value(b), of: b.amount, left: L.left(b) - value(b), note: billNote(b) })) }),
    warn: chosen.filter((b) => b.unit && !b.paid).flatMap((b) => L.meterNotes(b, b.open, b.close)) };
}
const restText = (rest) => rest.map(({ b, left }) => `${b.due} ${periodShort(b.p)} ${left === null ? '(menunggu meter)' : rp(left)}`);
// Yang masih terutang saat ini, langsung dari buku. Tidak terpengaruh pilihan yang sedang diisi.
const owed = (h) => restText(L.state(h).open.map((b) => ({ b, left: L.left(b) })));
const brief = (l, n = 4) => (l.length > n ? `${l.slice(0, n).join(', ')}, dan ${l.length - n} lagi` : l.join(', '));
// Satu pengiriman. phase: ready, sending, unsure, refused. onDone hanya dipanggil bila layarnya masih terbuka.
function useSend(pay, onDone) {
  const { h, d } = pay, armed = useArmed(), alive = useRef(true), [phase, setPhase] = useState('ready'), [err, setErr] = useState('');
  const [snap] = useState({ items: pay.items(), draft: pay.draft() });
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function send() {
    if (!armed || mem.sending || phase !== 'ready') return;
    const bad = L.dateError(d.on) || (L.isClosed(monthOf(d.on)) && d.late.trim().length < 5 ? 'Tulis mengapa uang ini terlambat dicatat, minimal 5 huruf.' : ''); if (bad) { setErr(bad); return; }
    mem.sending = h.id; setErr(''); setPhase('sending'); bump(); await new Promise((r) => setTimeout(r, 350)); mem.sending = null;
    const { on, late, key } = d;
    // Perubahan yang masuk akal: meter dibetulkan satu angka, atau tarif naik. Rumus pada tagihan tetap cocok dengan jumlahnya.
    if (trouble === 'bentrok') { trouble = null; const b = L.bills.find((x) => x.id === snap.items.at(-1).id); if (b.unit) { b.close += 1; b.amount += b.rate; } else { b.rate += 5000; b.amount += 5000; } }
    try {
      if (trouble === 'putus' || trouble === 'gagal') { const recorded = trouble === 'putus'; trouble = null; L.lose(h.id, snap.items, key, on, late, recorded); setPhase('unsure'); bump(); return; }
      const { receipt } = L.pay(h.id, snap.items, key, on, late); delete mem.draft[h.id]; mem.was = null;
      if (alive.current) { mem.done = null; mem.fresh = receipt.no; onDone(receipt); } else mem.done = receipt.no;
    } catch (e) {
      // Uang di tangan tidak berubah walau tagihannya berubah. Jumlah yang tadi diserahkan dikunci, tidak ikut naik ke sisa yang baru.
      mem.was = Object.fromEntries(snap.items.map((x) => [x.id, x.left])); d.key += '+'; d.cash = num(snap.draft.total); d.pick = Object.fromEntries(pay.able.map((b) => [b.id, false])); d.amt = {};
      snap.items.forEach((x) => { const b = L.bills.find((y) => y.id === x.id), n = Math.min(x.amount, L.left(b) || 0); d.pick[b.id] = n > 0; if (n && n < L.left(b)) d.amt[b.id] = num(n); });
       setErr(e.message); setPhase('refused'); }
    bump();
  }
  return { armed, phase, err, clearErr: () => setErr(''), send, snap: snap.draft };
}
const UNSURE = 'Jawaban server tidak diterima, jadi belum pasti tercatat. Jangan terima uang lagi. Periksa dahulu.';
// Memeriksa pembayaran yang belum pasti. Mengembalikan kuitansi, atau null bila memang tidak tercatat.
function settle() {
  const w = L.wait; if (!w) return null; const r = L.settle();
  if (r) { delete mem.draft[w.h]; mem.fresh = r.no; } else mem.note = { h: w.h, text: `Sudah diperiksa: ${rp(w.total)} tadi tidak tercatat. Kuitansinya boleh diterbitkan sekarang.` };
  bump(); return r;
}
const slipText = (r) => [`KUITANSI No. ${noText(r.no)}`, `${L.rt.name}, diterima ${dateText(r.on)}`, `Terima dari ${r.name}, rumah ${r.houseNo}`, ...r.items.map((x) => `- ${x.due} ${periodShort(x.p)}: ${rp(x.amount)}${x.left ? ` (sisa ${rp(x.left)})` : ''}`), `Jumlah ${rp(r.total)}`, `Diterima oleh ${r.by}`].join('\n');

// Berkas kuitansi: PDF ditulis sendiri dengan huruf bawaan PDF, jadi tidak perlu pustaka atau jaringan.
const winAnsi = (t) => t.replace(/−/g, '-').replace(/→/g, 'ke').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const bungkus = (t, n) => winAnsi(t).split(' ').reduce((l, w) => { const last = l[l.length - 1]; if (!last) l.push(w); else if (last.length + w.length < n) l[l.length - 1] = `${last} ${w}`; else l.push(w); return l; }, []).flatMap((s) => s.match(new RegExp(`.{1,${n}}`, 'g')) || ['']);
// Lebar huruf Helvetica untuk karakter yang muncul pada nominal, supaya angka bisa rata kanan.
const lebarAngka = (s, size) => [...s].reduce((a, c) => a + ({ R: 722, p: 556, '.': 278, '-': 333 }[c] || 556), 0) * size / 1000;
function barisKuitansi(rt, r) {
  const out = [], add = (t, size = 10, bold = false, gap = 3, kanan = '', garis = false) => bungkus(t, Math.floor((kanan ? 470 : 660) / size)).forEach((s, i) => out.push({ s, size, bold, gap: i ? 2 : gap, kanan: i ? '' : kanan, garis: !i && garis }));
  add(`${rt.name}, ${rt.place}`, 10, false, 0); add(`KUITANSI No. ${noText(r.no)}`, 18, true, 8);
  if (r.void) { add('BATAL', 24, true, 8); add(`Dibatalkan ${dateText(r.void.at)} oleh ${r.void.by}: ${r.void.reason}`, 10, true); }
  add(`Telah terima dari ${r.name}, rumah ${r.houseNo}`, 11, false, 16, '', true); add(rp(r.total), 24, true, 8); add(terbilang(r.total));
  [...new Set(r.items.map((x) => x.p))].sort().forEach((p) => { add(periodName(p), 11, true, 16, '', true); r.items.filter((x) => x.p === p).forEach((x) => { add(x.due, 10, false, 6, rp(x.amount)); const ket = [x.left > 0 && `cicilan, sisa ${rp(x.left)}`, x.note].filter(Boolean).join('; '); if (ket) add(ket, 8); }); });
  add('Jumlah', 13, true, 18, rp(r.total), true);
  add(`Diterima ${tanggalPanjang(r.on)} oleh ${r.by}${r.at !== r.on ? `, dicatat ${dateText(r.at)}` : ''}.`, 10, false, 18);
  if (r.late) add(`Terlambat dicatat: ${r.late}. Dibukukan di ${periodName(r.booked)}.`);
  return out;
}
// A5 tegak, garis tagih di kepala: pinus bila berlaku, jingga bila batal. Baris yang tidak muat pindah halaman.
function pdfKuitansi(rt, r) {
  const esc = (s) => s.replace(/[\\()]/g, '\\$&'), kepala = `${r.void ? '0.925 0.392 0.149' : '0.059 0.29 0.22'} rg 36 566 348 6 re f 0 g`, pages = [[kepala]]; let y = 560;
  const teks = (l, t, x) => `BT /F${l.bold ? 2 : 1} ${l.size} Tf ${x.toFixed(1)} ${y} Td (${esc(t)}) Tj ET`;
  barisKuitansi(rt, r).forEach((l) => { y -= l.gap + l.size; if (y < 36) { pages.push([kepala]); y = 552 - l.size; } const page = pages[pages.length - 1]; if (l.garis) page.push(`0.83 G 36 ${y + l.size + 5} m 384 ${y + l.size + 5} l S 0 G`); page.push(teks(l, l.s, 36)); if (l.kanan) page.push(teks(l, winAnsi(l.kanan), 384 - lebarAngka(winAnsi(l.kanan), l.size))); });
  const font = (n) => `<</Type/Font/Subtype/Type1/BaseFont/${n}/Encoding/WinAnsiEncoding>>`;
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]/Count ${pages.length}>>`, font('Helvetica'), font('Helvetica-Bold'),
    ...pages.flatMap((c, i) => [`<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 595]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${c.join('\n').length}>>stream\n${c.join('\n')}\nendstream`])];
  let text = '%PDF-1.4\n'; const at = objs.map((o, i) => { const p = text.length; text += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), xref = text.length;
  text += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}
function unduhKuitansi(r) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([pdfKuitansi(L.rt, r)], { type: 'application/pdf' }));
  a.download = `kuitansi-${noText(r.no)}-rumah-${r.houseNo.replace(/[^\w-]+/g, '-')}${r.void ? '-batal' : ''}.pdf`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function salinKuitansi(r) {
  const text = `${r.void ? 'BATAL\n' : ''}${slipText(r)}`;
  try { if (navigator.share) { await navigator.share({ text }); return ''; } await navigator.clipboard.writeText(text); return 'Teks kuitansi disalin. Tempelkan pada pesan untuk warga.'; }
  catch (e) { return e.name === 'AbortError' ? '' : 'Teks tidak bisa disalin di peramban ini. Unduh PDF sebagai gantinya.'; }
}

// Komponen dasar. Aturan uang tidak ada di sini: semuanya dari data.js dan logic.js.
const ICON = {
  home: 'M3 10.5 12 3l9 7.5M5 9.5V21h5v-6h4v6h5V9.5', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  bill: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3', drop: 'M12 3s6 6.3 6 11a6 6 0 0 1-12 0c0-4.7 6-11 6-11z', receipt: 'M6 2h9l5 5v15H6zM14 2v6h6M10 13h6M10 17h6',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', gear: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', down: 'M6 9l6 6 6-6', more: 'M5 12h.01M12 12h.01M19 12h.01',
  alert: 'M12 3 2 21h20zM12 10v5M12 18h.01', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', download: 'M12 3v12M7 11l5 5 5-5M4 21h16', print: 'M7 9V3h10v6M7 18H4v-8h16v8h-3M7 14h10v7H7z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', wallet: 'M3 7h16a2 2 0 0 1 2 2v10H3zM3 7V5h13v2M16 14h.01', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
};
const Icon = ({ n, s = 16 }) => html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=${n === 'more' ? 3 : 1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d=${ICON[n]}/></svg>`;
const cx = (...a) => a.filter(Boolean).join(' ');

function Btn({ kind, size, icon, label, href, children, className: c, ...p }) {
  const cls = cx('btn', kind, size, !children && 'icon', c), body = html`${icon && html`<${Icon} key="btn-icon" n=${icon}/>`}${children}`;
  return href ? html`<a className=${cls} href=${href} aria-label=${label} ...${p}>${body}</a>` : html`<button type="button" className=${cls} aria-label=${label} ...${p}>${body}</button>`;
}
const Pill = ({ kind, children }) => html`<span className=${cx('pill', kind)}>${children}</span>`;
const Plate = ({ no, lg }) => html`<span className=${cx('plate', lg && 'lg')} title=${no}><span aria-hidden="true">${shortNo(no)}</span><span className="sr">Rumah ${no}</span></span>`;
const shortNo = (no) => (no.length <= 4 ? no : no.replace(/Gg\. Melati Dalam /, 'MD').replace(/Gg\. Melati /, 'M').replace(/Blok /, '').replace(/Ruko /, 'R'));
const Bar = ({ v, of, label }) => html`<div className="bar" role="img" aria-label=${label || `${of ? Math.round((v / of) * 100) : 0}%`}><i style=${{ width: `${of ? (v / of) * 100 : 0}%` }}></i></div>`;
const Note = ({ kind, children, action }) => html`<div className=${cx('note', kind)} role=${kind === 'bad' ? 'alert' : 'status'}><${Icon} n=${kind === 'ok' ? 'check' : 'alert'}/><div>${children}</div>${action}</div>`;
const Empty = ({ icon = 'search', title, children, action }) => html`<div className="empty"><span className="ic"><${Icon} n=${icon} s=${18}/></span><h2>${title}</h2><p>${children}</p>${action}</div>`;
const Stat = ({ label, value, sub }) => html`<div className="stat"><dt>${label}</dt><dd>${value}${sub && html`<small>${sub}</small>`}</dd></div>`;

// Segmen: penanda berpindah mengikuti pilihan.
function Seg({ value, options, onPick, label }) {
  const box = useRef(), thumb = useRef();
  useIsoLayoutEffect(() => { const b = box.current.querySelector('[aria-pressed="true"]'), t = thumb.current; t.style.display = b ? '' : 'none'; if (b) { t.style.width = `${b.offsetWidth}px`; t.style.translate = `${b.offsetLeft}px 0`; } });
  return html`<div className="seg" ref=${box} role="group" aria-label=${label}><span className="thumb" ref=${thumb} aria-hidden="true"></span>${options.map(([k, t, n]) => html`<button type="button" key=${k} aria-pressed=${value === k} onClick=${() => onPick(k)}>${t}${n !== undefined && html`<span className="n">${n}</span>`}</button>`)}</div>`;
}

// Menu memakai popover bawaan: tutup lewat Escape atau klik luar. Panah memindahkan fokus.
let menuId = 0;
function Menu({ trigger, items, label, kind, size, end }) {
  const [id] = useState(() => `menu${++menuId}`), box = useRef(), btn = useRef();
  const place = (e) => {
    if (e.newState !== 'open') return;
    const m = box.current, r = btn.current.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, up = r.bottom + h + 8 > innerHeight && r.top > h;
    const left = Math.min(Math.max(8, end ? r.right - w : r.left), innerWidth - w - 8);
    m.style.left = `${left}px`; m.style.top = `${up ? r.top - h - 4 : r.bottom + 4}px`; m.style.setProperty('--origin', `${up ? 'bottom' : 'top'} ${end ? 'right' : 'left'}`);
    m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  };
  useEffect(() => { const m = box.current; m.addEventListener('toggle', place); return () => m.removeEventListener('toggle', place); });
  const arrows = (e) => { if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); const l = [...box.current.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); };
  return html`<button type="button" ref=${btn} className=${cx('btn', kind, size, !trigger && 'icon')} popovertarget=${id} aria-haspopup="menu" aria-label=${label}>${trigger || html`<${Icon} n="more"/>`}</button>
    <div className="menu" id=${id} ref=${box} popover="auto" role="menu" onKeyDown=${arrows}>${items.map((x, i) => (x ? html`<button type="button" role="menuitem" key=${i} disabled=${x.disabled} onClick=${() => { box.current.hidePopover(); x.run(); }}>${x.icon && html`<${Icon} n=${x.icon}/>`}<span>${x.label}</span>${x.tail && html`<span className="tail">${x.tail}</span>`}</button>` : html`<hr key=${i}/>`))}</div>`;
}

// Dialog bawaan: fokus terkurung, Escape menutup. Menutup diberi animasi singkat.
function Modal({ kind = 'modal', onClose, label, children, locked }) {
  const d = useRef(), going = useRef(false), opener = useRef(document.activeElement);
  const close = (after) => {
    if (going.current) return; going.current = true; d.current.dataset.closing = '';
    setTimeout(() => { shut = Date.now(); d.current?.close(); (after || onClose)(); }, 170);
  };
  useIsoLayoutEffect(() => {
    const el = d.current, restoreTo = opener.current; el.showModal(); (el.querySelector('[autoFocus]') || el).focus({ preventScroll: true });
    return () => { el.close(); if (restoreTo?.isConnected) restoreTo.focus({ preventScroll: true }); };
  }, []);
  return html`<dialog className=${kind} ref=${d} tabIndex="-1" aria-label=${label} onCancel=${(e) => { e.preventDefault(); if (!locked) close(); }} onPointerDown=${(e) => { if (e.target === d.current && !locked) close(); }}>${typeof children === 'function' ? children(close) : children}</dialog>`;
}
const Head = ({ title, sub, onClose, lead, children }) => html`<div className="d-head">${lead}<div className="grow"><h2>${title}</h2>${sub && html`<p>${sub}</p>`}</div>${children}<${Btn} kind="ghost" size="sm" icon="x" label="Tutup" onClick=${() => onClose()}/></div>`;

// Kabar singkat. Lapisan popover, supaya tetap terlihat di atas dialog.
let toasts = [], toastSeq = 0, drawToasts = () => {};
function toast(text, link) { const id = ++toastSeq; toasts = [...toasts, { id, text, link }].slice(-3); drawToasts(); if (!link) setTimeout(() => dropToast(id), 6000); }
function dropToast(id) { toasts = toasts.filter((t) => t.id !== id); drawToasts(); }
function Toasts() {
  const box = useRef(), [revision, set] = useState(0);
  drawToasts = () => set((n) => n + 1);
  useEffect(() => { const el = box.current; if (el.matches(':popover-open')) el.hidePopover(); if (toasts.length) el.showPopover(); }, [revision]);
  return html`<div className="toasts" ref=${box} popover="manual" role="status">${toasts.map((t) => html`<div className="toast" key=${t.id}><${Icon} n="check"/><div className="grow">${t.text}${t.link && html` <a href=${t.link[0]} onClick=${() => dropToast(t.id)}>${t.link[1]}</a>`}</div><button type="button" aria-label="Tutup kabar" onClick=${() => dropToast(t.id)}><${Icon} n="x" s=${14}/></button></div>`)}</div>`;
}

function Field({ label, error, hint, children, id }) {
  return html`<div className="field"><label htmlFor=${id}>${label}</label>${children}${error ? html`<p className="err" id=${`${id}-err`}>${error}</p>` : hint && html`<p className="hint">${hint}</p>`}</div>`;
}

// Grafik batang satu seri. Nilai muncul saat diarahkan atau difokus, dan juga ada sebagai teks untuk pembaca layar.
function BarChart({ data, label, height = 180, onPick }) {
  const box = useRef(), [w, setW] = useState(600), [at, setAt] = useState(null);
  useIsoLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width))); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const top = Math.max(1, ...data.map((d) => d.v)), step = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(top / 2))).find((s) => s * 2 >= top) || top, max = step * 2;
  const L0 = 44, H = height - 22, slot = (w - L0) / data.length, bw = Math.min(36, slot * .6);
  const short = (n) => (n >= 1e6 ? `${num(Math.round(n / 1e5) / 10)} jt` : n >= 1e3 ? `${num(Math.round(n / 1e3))} rb` : num(n));
  const shape = (x, h) => { const r = Math.min(4, h), y = H - h; return `M${x} ${H}V${y + r}a${r} ${r} 0 0 1 ${r} -${r}h${bw - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${H}Z`; };
  return html`<div ref=${box} style=${{ position: "relative" }}><svg className="chart" viewBox=${`0 0 ${w} ${height}`} height=${height} role="group" aria-label=${label}>
    ${[0, 1, 2].map((i) => html`<g key=${i}><line x1=${L0} x2=${w} y1=${H - (H - 14) * (i / 2)} y2=${H - (H - 14) * (i / 2)}/><text x=${L0 - 8} y=${H - (H - 14) * (i / 2) + 4} textAnchor="end">${short(step * i)}</text></g>`)}
    ${data.map((d, i) => { const x = L0 + slot * i + (slot - bw) / 2, h = (d.v / max) * (H - 14); return html`<g className="kolom-b" key=${d.k} tabIndex="0" role=${onPick ? 'button' : 'img'} aria-label=${`${d.full}: ${rp(d.v)}`} onPointerEnter=${() => setAt(i)} onPointerLeave=${() => setAt(null)} onFocus=${() => setAt(i)} onBlur=${() => setAt(null)} onClick=${() => onPick?.(d.k)} onKeyDown=${(e) => { if (e.key === 'Enter' && onPick) onPick(d.k); }}>
        <rect x=${L0 + slot * i + 2} y="2" width=${slot - 4} height=${H - 2} fill="transparent" rx="6"/>${d.v > 0 && html`<path d=${shape(x, Math.max(2, h))}/>`}<text x=${x + bw / 2} y=${height - 5} textAnchor="middle">${d.t}</text></g>`; })}
  </svg>${at !== null && data[at] && html`<div className="tip" style=${{ position: "absolute", left: `${Math.min(w - 150, Math.max(0, L0 + slot * at + slot / 2 - 70))}px`, top: 0 }} aria-hidden="true"><b>${rp(data[at].v)}</b>${data[at].full}</div>`}</div>`;
}

// Kerangka aplikasi, pencarian cepat, rute, dan penyimpanan lokal (backend simulasi).
function save() { savePreviewLedger(L); }
function load() { L = initializePreviewLedger(L.kind); }
function resetDemo() { resetPreviewLedger(L.kind); location.hash = '#/'; location.reload(); }

const NAV = [['', 'Ringkasan', 'home'], ['tagihan', 'Tagihan', 'bill'], ['warga', 'Warga', 'users'], ['meter', 'Meter air', 'drop'], ['kuitansi', 'Kuitansi', 'receipt'], ['laporan', 'Laporan', 'chart'], ['pengaturan', 'Pengaturan', 'gear']];
const badge = (k) => (k === 'tagihan' ? L.houses.filter((h) => L.state(h).can.length).length : k === 'meter' ? L.unread().length : 0);
const route = () => { const [, page = '', ...rest] = (typeof window === 'undefined' ? '' : window.location.hash).split('/'); return { page, arg: rest.length ? decodeURIComponent(rest.join('/')) : null }; };

function Pending() {
  const w = L.wait, r = mem.done && L.receipt(mem.done);
  const check = () => { const { h } = w; settle(); go(`#/tagihan/${h}`); bump(); };
  return html`${w && html`<${Note} kind="bad" action=${html`<${Btn} size="sm" onClick=${check}>Periksa sekarang<//>`}><b>Rumah ${L.house(w.h).no}, ${rp(w.total)}: belum pasti tercatat.</b> Jangan terima uang lagi sebelum diperiksa.<//>`}
    ${r && html`<${Note} kind="ok" action=${html`<${Btn} size="sm" kind="ghost" onClick=${() => { mem.done = null; bump(); }}>Tutup<//>`}><b>Rumah ${r.houseNo}: ${rp(r.total)} tercatat</b> pada <a className="link" href=${`#/kuitansi/${r.no}`}>kuitansi ${noText(r.no)}</a>.<//>`}`;
}

function Command({ onClose }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), t = q.trim();
  const pages = NAV.map(([k, n, i]) => ({ g: 'Buka', icon: i, t: n, to: `#/${k}` })).concat([{ g: 'Aksi', icon: 'plus', t: 'Tambah warga', to: '#/warga/baru' }, { g: 'Aksi', icon: 'lock', t: 'Tutup buku', to: '#/laporan/tutup' }]);
  const houses = t ? L.houses.filter((h) => hit(h, t)).sort((a, b) => (sameKey(b.no) === sameKey(t)) - (sameKey(a.no) === sameKey(t))).slice(0, 6).map((h) => ({ g: 'Rumah', icon: 'wallet', t: `${h.no} · ${h.name}`, s: L.state(h).due ? `Sisa ${rp(L.state(h).due)}` : houseStatus(h).text, to: `#/tagihan/${h.id}` })) : [];
  const slips = t ? [...L.receipts].reverse().filter((r) => hitSlip(r, t)).slice(0, 4).map((r) => ({ g: 'Kuitansi', icon: 'receipt', t: `${noText(r.no)} · ${r.name}`, s: rp(r.total), to: `#/kuitansi/${r.no}` })) : [];
  const list = [...houses, ...slips, ...pages.filter((p) => !t || match(p.t, t))], i = Math.min(at, list.length - 1);
  useEffect(() => document.getElementById(`opt${i}`)?.scrollIntoView({ block: 'nearest' }), [i]);
  return html`<${Modal} kind="modal cmd" label="Cari dan lompat" onClose=${onClose}>${(close) => {
    const pick = (x) => close(() => { onClose(); go(x.to); });
    const keys = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i + 1) % (list.length || 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i - 1 + list.length) % (list.length || 1)); } else if (e.key === 'Enter' && list[i] && !e.repeat) { e.preventDefault(); pick(list[i]); } };
    return html`<div className="d-head"><${Icon} n="search"/><input className="grow" autoFocus aria-label="Cari rumah, nama, kuitansi, atau halaman" placeholder="Cari rumah, nama, kuitansi, atau halaman" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant=${list[i] ? `opt${i}` : ''} value=${q} onInput=${(e) => { setQ(e.target.value); setAt(0); }} onKeyDown=${keys}/><kbd>Esc</kbd></div>
      <div className="d-body" id="cmd-list" role="listbox" aria-label="Hasil">${list.length ? list.map((x, n) => html`${list[n - 1]?.g !== x.g && html`<h3 role="presentation">${x.g}</h3>`}<button type="button" className="opt" id=${`opt${n}`} role="option" tabIndex="-1" aria-selected=${n === i} onPointerMove=${() => setAt(n)} onClick=${() => pick(x)}><${Icon} n=${x.icon}/><span className="grow">${x.t}</span>${x.s && html`<small>${x.s}</small>`}</button>`) : html`<${Empty} title="Tidak ada yang cocok">Coba nomor rumah, nama kepala keluarga, atau nomor kuitansi.<//>`}</div>`;
  }}<//>`;
}

function App() {
  const [, set] = useState(0), [at, setAt] = useState(route), [cmd, setCmd] = useState(false), [more, setMore] = useState(false);
  root = () => { save(); set((n) => n + 1); };
  useEffect(() => {
    const move = () => { setAt(route()); setMore(false); };
    const keys = (e) => { const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName); if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !document.querySelector('dialog[open]'))) { e.preventDefault(); setCmd(true); } };
    addEventListener('hashchange', move); addEventListener('keydown', keys); return () => { removeEventListener('hashchange', move); removeEventListener('keydown', keys); };
  }, []);
  const { page, arg } = at, here = NAV.find((n) => n[0] === page) || NAV[0];
  // Ganti halaman: judul, posisi gulir, dan fokus ikut pindah. Membuka lembar samping tidak menggulir.
  useIsoLayoutEffect(() => { document.title = `${here[1]} · RT-Billing`; scrollTo(0, 0); if (!document.querySelector('dialog[open]')) document.getElementById('judul')?.focus({ preventScroll: true }); }, [here, page]);
  const Page = { '': Ringkasan, tagihan: Tagihan, warga: Warga, meter: Meter, kuitansi: Kuitansi, laporan: Laporan, pengaturan: Pengaturan }[page] || Ringkasan;
  const link = ([k, t, i]) => { const n = badge(k); return html`<a key=${k} href=${`#/${k}`} aria-current=${page === k ? 'page' : null}><${Icon} n=${i}/>${t}${n > 0 && html`<span className="n">${n}<span className="sr"> menunggu</span></span>`}</a>`; };
  const logo = html`<span className="logo" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="7" width="4" height="8" rx="1"/><rect x="6" y="1" width="4" height="14" rx="1"/><rect x="11" y="10" width="4" height="5" rx="1" opacity=".55"/></svg></span>`;
  return html`<a className="lompat" href="#isi" onClick=${(e) => { e.preventDefault(); document.getElementById('isi').focus(); }}>Lompat ke isi</a>
    <div className="app">
      <aside className="side"><div className="org">${logo}<div className="grow"><b>${L.rt.name}</b><span>${L.rt.place}</span></div></div>
        <button type="button" className="cari" onClick=${() => setCmd(true)}><${Icon} n="search"/><span>Cari…</span><kbd>Ctrl K</kbd></button>
        <nav className="nav" aria-label="Utama">${NAV.map(link)}</nav>
        <div className="sisa"><p className="demo">Data rekaan, tersimpan di browser ini. <a className="link" href="/">Halaman depan</a></p><div className="me"><span className="avatar" aria-hidden="true">${L.rt.officer.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span><div className="grow"><b>${L.rt.officer}</b><div className="muted">Bendahara</div></div></div></div></aside>
      <div className="kolom">
        <div className="top">${logo}<b>${L.rt.name}</b><${Btn} kind="ghost" icon="search" label="Cari" onClick=${() => setCmd(true)}/></div>
        <main id="isi" tabIndex="-1"><div className="halaman" key=${page}><${Pending}/><${Page} arg=${arg}/></div></main>
      </div>
      <nav className="tabbar" aria-label="Utama (ponsel)">${[NAV[0], NAV[1], NAV[3], NAV[4]].map(([k, t, i]) => html`<a key=${k} href=${`#/${k}`} aria-current=${page === k ? 'page' : null}><${Icon} n=${i} s=${20}/>${t}</a>`)}<button type="button" aria-current=${['warga', 'laporan', 'pengaturan'].includes(page) ? 'page' : null} onClick=${() => setMore(true)}><${Icon} n="more" s=${20}/>Lainnya</button></nav>
    </div>
    ${more && html`<${Modal} label="Menu lainnya" onClose=${() => setMore(false)}>${(close) => html`<${Head} title="Lainnya" sub=${`${L.rt.name} · ${L.rt.officer}`} onClose=${close}/><div className="d-body"><nav className="nav" aria-label="Lainnya">${[NAV[2], NAV[5], NAV[6]].map(link)}<a href="/"><${Icon} n="left"/>Halaman depan</a></nav></div>`}<//>`}
    ${cmd && html`<${Command} onClose=${() => setCmd(false)}/>`}
    <${Toasts}/>`;
}

// Ringkasan, Tagihan, dan Warga.

/* ── Ringkasan ── */
const TILE = [['late', 'Tunggakan'], ['open', 'Belum dibayar'], ['part', 'Sebagian'], ['meter', 'Menunggu meter'], ['paid', 'Lunas']];
const tileKind = (h) => { const k = houseStatus(h).kind; return k === 'sending' ? 'unsure' : k === 'none' || k === 'zero' ? 'meter' : k; };

function Denah() {
  const [only, setOnly] = useState(null), tip = useRef();
  const all = L.houses.map((h) => ({ h, s: L.state(h), k: tileKind(h) }));
  const show = (e, x) => {
    const t = tip.current, r = e.currentTarget.getBoundingClientRect(), st = houseStatus(x.h, x.s);
    t.replaceChildren(Object.assign(document.createElement('b'), { textContent: `Rumah ${x.h.no}` }), `${x.h.name}`, document.createElement('br'), `${st.text}${x.s.due ? ` · sisa ${rp(x.s.due)}` : ''}`);
    t.showPopover(); t.style.left = `${Math.min(innerWidth - t.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - t.offsetWidth / 2))}px`; t.style.top = `${r.top - t.offsetHeight - 6 > 4 ? r.top - t.offsetHeight - 6 : r.bottom + 6}px`;
  };
  const hide = () => tip.current?.matches(':popover-open') && tip.current.hidePopover();
  useEffect(() => { addEventListener('scroll', hide, { passive: true }); return () => removeEventListener('scroll', hide); }, []);
  return html`<section className="card" aria-labelledby="h-denah"><header><div><h2 id="h-denah">Denah tagihan</h2><p>Satu petak satu rumah. Ketuk untuk menerima pembayaran.</p></div></header><div className="isi">
    <div className="legend" role="group" aria-label="Sorot status">${TILE.map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${only === k} onClick=${() => setOnly(only === k ? null : k)}><span className=${cx('sw', k)} aria-hidden="true"></span>${t}<b>${all.filter((x) => x.k === k).length}</b></button>`)}</div>
    <div className="denah">${all.map((x) => html`<button type="button" key=${x.h.id} className=${cx('petak', x.k)} style=${x.k === 'part' ? { '--share': `${Math.round((x.s.paid / (x.s.billed || 1)) * 100)}%` } : undefined} data-dim=${only && only !== x.k ? '' : null} aria-label=${`Rumah ${x.h.no}, ${x.h.name}, ${houseStatus(x.h, x.s).text}`} onClick=${() => { hide(); go(`#/tagihan/${x.h.id}`); }} onPointerEnter=${(e) => e.pointerType === 'mouse' && show(e, x)} onPointerLeave=${hide} onFocus=${(e) => e.currentTarget.matches(':focus-visible') && show(e, x)} onBlur=${hide}>${shortNo(x.h.no)}</button>`)}</div>
  </div><div className="tip" popover="manual" ref=${tip} aria-hidden="true"></div></section>`;
}

const EmptyStart = () => html`<section className="card"><${Empty} icon="users" title="Belum ada data" action=${html`<div className="row"><${Btn} kind="primary" icon="plus" href="#/warga/baru">Tambah warga<//><${Btn} href="#/pengaturan">Atur iuran<//></div>`}>Tambahkan warga dan iuran, lalu buat tagihan bulan pertama. Angka akan muncul di sini.<//></section>`;

function Ringkasan() {
  const p = L.period;
  if (!p) return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Ringkasan</h1></div></div><${EmptyStart}/>`;
  const t = L.totals(p), arr = L.arrears(), old = arr.reduce((s, x) => s + x.s.lateDue, 0), month = monthOf(TODAY), bln = MONTHS[+p.slice(5) - 1];
  const unread = L.unread().length, can = L.houses.filter((h) => L.state(h).can.length).length, closable = L.closable, pct = t.billed ? Math.round((t.got / t.billed) * 100) : 0;
  const todo = [
    arr.length && ['alert', `${arr.length} rumah menunggak`, `${rp(old)} dari bulan sebelumnya`, () => { mem.f = 'late'; mem.q = ''; go('#/tagihan'); }],
    unread && ['drop', `${unread} meter belum diisi`, 'Tagihan air belum bisa dihitung', () => go('#/meter')],
    closable && ['lock', `Buku ${periodName(closable)} belum ditutup`, `${num(L.sheet(closable).n)} kuitansi, ${rp(L.sheet(closable).total)}`, () => go('#/laporan/tutup')],
    can && ['wallet', `${can} rumah bisa ditagih`, 'Semua bulan sampai sekarang', () => { mem.f = 'todo'; mem.q = ''; go('#/tagihan'); }],
  ].filter(Boolean);
  const months = [...new Set(L.periods.filter((m) => m <= month).concat(month))].slice(-6).map((m) => ({ k: m, t: MONTHS[+m.slice(5) - 1].slice(0, 3), full: periodName(m), v: L.cash(m).total }));
  const last = L.receipts.slice(-5).reverse();
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Ringkasan</h1><p>Tagihan ${periodName(p)} · hari ini ${dateText(TODAY)}</p></div>
      <div className="row"><${Btn} icon="drop" href="#/meter">Isi meter<//><${Btn} kind="primary" icon="plus" onClick=${() => { mem.f = 'todo'; mem.q = ''; go('#/tagihan'); }}>Terima pembayaran<//></div></div>
    <section className="card hero" aria-label=${`Penagihan ${periodName(p)}`}>
      <div><p className="muted">Terkumpul untuk ${bln}</p><p className="big">${rp(t.got)}</p><p className="muted">dari <b className="num">${rp(t.billed)}</b> yang ditagih</p>
        <${Bar} v=${t.got} of=${t.billed} label=${`${pct}% terkumpul`}/><div className="pair"><span><b>${pct}%</b> <span className="muted">· ${rp(t.left)} belum masuk</span></span><span className="muted">${t.houses - t.openHouses} dari ${t.houses} rumah lunas untuk ${bln}</span></div></div>
      <div><div className="dues">${t.dues.map((d) => html`<div className="due-row" key=${d.id}><span>${d.name} <span className="muted">· ${d.n}/${d.of} lunas${d.unread ? `, ${d.unread} menunggu meter` : ''}</span></span><b>${rp(d.got)}</b><${Bar} v=${d.got} of=${d.billed} label=${`${d.name}: ${rp(d.got)} dari ${rp(d.billed)}`}/></div>`)}</div></div>
    </section>
    <div className="cols"><div className="stack"><${Denah}/>
        <section className="card" aria-labelledby="h-in"><header><div><h2 id="h-in">Uang masuk per bulan</h2><p>Menurut bulan pembukuan. ${periodName(month)}: <b className="num">${rp(L.cash(month).total)}</b></p></div><${Btn} size="sm" href="#/laporan">Buka laporan<//></header><div className="isi"><${BarChart} data=${months} label="Uang masuk enam bulan terakhir" onPick=${(m) => { mem.lm = m; go('#/laporan'); }}/></div></section></div>
      <div className="stack"><section className="card" aria-labelledby="h-todo"><header><h2 id="h-todo">Perlu tindakan</h2></header>${todo.length ? html`<ul className="list">${todo.map(([i, a, b, run]) => html`<li key=${a}><button type="button" className="baris-link" onClick=${run}><${Icon} n=${i}/><span className="t"><span>${a}</span><small>${b}</small></span><${Icon} n="right"/></button></li>`)}</ul>` : html`<${Empty} icon="check" title="Semua beres">Tidak ada yang menunggu Anda.<//>`}</section>
        <section className="card" aria-labelledby="h-last"><header><h2 id="h-last">Pembayaran terakhir</h2><a className="link" href="#/kuitansi">Semua</a></header><ul className="list">${last.map((r) => html`<li key=${r.no}><a className="baris-link" href=${`#/kuitansi/${r.no}`}><${Plate} no=${r.houseNo}/><span className="t"><span>${r.name}</span><small>${dateShort(r.on)} · ${noText(r.no)}${r.void ? ' · dibatalkan' : ''}</small></span>${r.void ? html`<s className="muted num">${rp(r.total)}</s>` : html`<b>${rp(r.total)}</b>`}</a></li>`)}</ul></section></div></div>`;
}

/* ── Tagihan ── */
const cell = (b) => { if (!b) return html`<span className="muted">–</span>`; const k = L.status(b); return k === 'meter' ? html`<span className="muted">menunggu meter</span>` : k === 'zero' ? html`<span className="muted">tidak ada</span>` : k === 'paid' ? html`<span className="muted" title="Lunas">${num(b.amount)} <span style=${{ color: "var(--ok)" }}>✓</span><span className="sr"> lunas</span></span>` : k === 'part' ? html`${num(L.left(b))}<span className="kecil">sisa dari ${num(b.amount)}</span>` : num(b.amount); };

function CreatePeriod({ p, onClose }) {
  const [err, setErr] = useState(''), houses = L.houses.filter((h) => h.active).length, dues = L.dues.filter((d) => d.active && d.rate > 0);
  return html`<${Modal} label=${`Buat tagihan ${periodName(p)}`} onClose=${onClose}>${(close) => html`<${Head} title=${`Buat tagihan ${periodName(p)}`} onClose=${close}/><div className="d-body"><p>${houses} rumah aktif akan ditagih:</p><ul className="list card">${dues.map((d) => html`<li className="baris-link" key=${d.id}><span className="t">${d.name}</span><b>${d.unit ? `${rp(d.rate)} per ${d.unit}` : rp(d.rate)}</b></li>`)}</ul><p className="muted">Tagihan air dihitung setelah meter diisi. Selama belum ada meter atau pembayaran, bulan ini masih bisa diurungkan.</p>${err && html`<${Note} kind="bad">${err}<//>`}</div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>Batal<//><${Btn} kind="primary" onClick=${() => { try { const n = L.createPeriod(p); bump(); close(); toast(`${num(n)} tagihan ${periodName(p)} dibuat.`); } catch (e) { setErr(e.message); } }}>Buat tagihan<//></div></div>`}<//>`;
}

function Tagihan({ arg }) {
  const [make, setMake] = useState(false), per = mem.p && L.periods.includes(mem.p) ? mem.p : L.period, house = arg && L.house(arg);
  if (!per) return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Tagihan</h1></div></div><${EmptyStart}/>`;
  const l = queue(), t = L.totals(per), dues = L.dues.filter((d) => t.dues.some((x) => x.id === d.id)), wide = dues.length <= 4, q = mem.q.trim(), next = nextPeriod(L.newest), unbilled = L.unbilled().length;
  const states = L.houses.map((h) => L.state(h));
  const undo = () => { const p = L.newest; try { L.undoPeriod(p); mem.p = null; bump(); toast(`Tagihan ${periodName(p)} diurungkan.`); } catch (e) { toast(e.message); } };
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Tagihan</h1><p>${periodName(per)} · ${t.houses} rumah</p></div>
      <div className="row"><${Menu} label="Pilih bulan tagihan" trigger=${html`<${Icon} n="calendar"/>${periodName(per)}<${Icon} n="down"/>`} items=${[...L.periods].reverse().map((p) => ({ label: periodName(p), tail: L.isClosed(p) ? 'buku ditutup' : p === L.period ? 'berjalan' : '', run: () => { mem.p = p; bump(); } }))}/>
        <${Menu} end label="Tindakan lain" items=${[{ icon: 'plus', label: `Buat tagihan ${periodName(next)}`, disabled: next > nextPeriod(monthOf(TODAY)), run: () => setMake(true) }, { icon: 'users', label: 'Tagihkan warga baru', tail: unbilled ? `${unbilled} rumah` : 'tidak ada', disabled: !unbilled, run: () => { const n = L.completePeriod(); bump(); toast(`${n} rumah ditambahkan ke tagihan.`); } }, null, { icon: 'x', label: `Urungkan ${periodName(L.newest)}`, disabled: !L.canUndo(L.newest), run: undo }]}/></div></div>
    <dl className="stats"><${Stat} label="Ditagih" value=${rp(t.billed)}/><${Stat} label="Terkumpul" value=${rp(t.got)}/><${Stat} label="Belum masuk" value=${rp(t.left)}/><${Stat} label="Rumah lunas" value=${`${t.houses - t.openHouses} / ${t.houses}`}/></dl>
    <section className="card" aria-label="Daftar tagihan">
      <div className="tools"><${Seg} label="Saring tagihan" value=${q ? null : mem.f} options=${FILTERS.map(([k, n, f]) => [k, n, states.filter(f).length])} onPick=${(k) => { mem.f = k; mem.q = ''; bump(); }}/>
        <div className="row"><label className="search"><span className="sr">Cari nomor rumah, nama, atau telepon</span><${Icon} n="search"/><input className="input" type="search" autoComplete="off" placeholder="Cari rumah atau nama" value=${mem.q} onInput=${(e) => { mem.q = e.target.value; bump(); }} onKeyDown=${(e) => { if (e.key === 'Enter' && q && l.length && (l.length === 1 || exact(l[0].h))) go(`#/tagihan/${l[0].h.id}`); if (e.key === 'Escape' && mem.q) { e.preventDefault(); mem.q = ''; bump(); } }}/></label>
          <${Menu} end label="Urutkan" trigger=${html`Urut: ${mem.sort === 'due' ? 'sisa terbesar' : 'nomor rumah'}<${Icon} n="down"/>`} items=${[{ label: 'Nomor rumah', run: () => { mem.sort = 'no'; bump(); } }, { label: 'Sisa terbesar', run: () => { mem.sort = 'due'; bump(); } }]}/></div></div>
      ${l.length ? html`<table className="tabel"><thead><tr><th scope="col">Rumah</th><th scope="col">Kepala keluarga</th>${wide ? dues.map((d) => html`<th scope="col" className="r" key=${d.id}>${d.name}</th>`) : html`<th scope="col" className="r">Iuran ${periodShort(per)}</th>`}<th scope="col">Status</th><th scope="col" className="r">Sisa semua bulan</th></tr></thead>
        <tbody>${l.map(({ h, s }) => { const bills = L.billsOf(h.id, per), st = houseStatus(h, s); return html`<tr key=${h.id} data-go aria-selected=${arg === h.id} onClick=${(e) => { if (!e.target.closest('a')) go(`#/tagihan/${h.id}`); }}>
          <td className="m-lead"><${Plate} no=${h.no}/></td>
          <td className="m-main"><a className="nama" href=${`#/tagihan/${h.id}`}>${h.name}</a><span className="kecil sm-only">${st.text}</span></td>
          ${wide ? dues.map((d) => html`<td className="r" key=${d.id}>${cell(bills.find((b) => b.d === d.id))}</td>`) : html`<td className="r">${rp(bills.reduce((a, b) => a + (b.amount || 0), 0))}<span className="kecil">${bills.filter((b) => b.amount && !L.left(b)).length} dari ${bills.filter((b) => b.amount).length} lunas</span></td>`}
          <td><${Pill} kind=${st.kind}>${st.text}<//></td>
          <td className="r m-end">${s.due ? html`<b>${rp(s.due)}</b>` : html`<span className="muted">–</span>`}</td></tr>`; })}</tbody></table>
        <p className="foot" role="status">${q ? `${plural(l.length, 'rumah')} cocok dari ${L.houses.length}` : COUNT[mem.f](l)}</p>`
      : html`<${Empty} title=${q ? `Tidak ada rumah yang cocok dengan “${q}”` : 'Tidak ada rumah di saringan ini'} action=${html`<${Btn} onClick=${() => { mem.q = ''; mem.f = 'all'; bump(); }}>Tampilkan semua rumah<//>`}>Coba nomor rumah, nama, atau empat angka telepon.<//>`}
    </section>
    ${make && html`<${CreatePeriod} p=${next} onClose=${() => setMake(false)}/>`}
    ${house && html`<${PaySheet} key=${house.id} h=${house}/>`}`;
}

/* ── Warga ── */
function HouseForm({ h, onClose, onSaved }) {
  const [v, setV] = useState(() => (h ? { no: h.no, name: h.name, phone: h.phone, active: h.active } : { no: '', name: '', phone: '', active: true })), [err, setErr] = useState({});
  const set = (k) => (e) => setV({ ...v, [k]: k === 'active' ? e.target.checked : e.target.value });
  const input = (k, label, extra = {}) => html`<${Field} id=${`w-${k}`} label=${label} error=${err[k]} hint=${extra.hint}><input className="input" id=${`w-${k}`} value=${v[k]} onInput=${set(k)} aria-invalid=${!!err[k]} aria-describedby=${err[k] ? `w-${k}-err` : null} autoComplete="off" ...${extra}/><//>`;
  return html`<${Modal} label=${h ? 'Ubah warga' : 'Tambah warga'} onClose=${onClose}>${(close) => html`<form className="d-wrap" noValidate onSubmit=${(e) => { e.preventDefault(); const r = L.saveHouse(h?.id, v); if (r.errors) { setErr(r.errors); document.getElementById(`w-${Object.keys(r.errors)[0]}`).focus(); return; } bump(); close(() => { onClose(); onSaved(r.id); }); }}>
    <${Head} title=${h ? 'Ubah warga' : 'Tambah warga'} onClose=${close}/>
    <div className="d-body">${input('no', 'Nomor atau alamat rumah', { autoFocus: true, hint: 'Contoh: 12A atau Gg. Melati 4' })}${input('name', 'Nama kepala keluarga')}${input('phone', 'Telepon', { type: 'tel', inputMode: 'tel', hint: 'Boleh dikosongkan.' })}
      <label className="row"><input type="checkbox" className="switch" checked=${v.active} onChange=${set('active')}/>Aktif ditagih tiap bulan</label></div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>Batal<//><button type="submit" className="btn primary">Simpan</button></div></div></form>`}<//>`;
}

function HouseSheet({ h }) {
  const [edit, setEdit] = useState(false), s = L.state(h), st = houseStatus(h, s), slips = L.receipts.filter((r) => r.h === h.id).reverse(), open = [...s.open];
  return html`<${Modal} kind="sheet" label=${`Rumah ${h.no}, ${h.name}`} onClose=${() => go('#/warga')}>${(close) => html`<${Head} lead=${html`<${Plate} no=${h.no} lg/>`} title=${h.name} sub=${h.phone || 'Telepon belum diisi'} onClose=${close}/>
    <div className="d-body">
      <div className="row"><${Pill} kind=${h.active ? st.kind : 'none'}>${h.active ? st.text : 'Tidak aktif'}<//><span className="grow"></span><${Btn} size="sm" onClick=${() => setEdit(true)}>Ubah data<//></div>
      <dl className="stats"><${Stat} label="Harus dibayar" value=${rp(s.due)}/><${Stat} label="Kuitansi berlaku" value=${slips.filter((r) => !r.void).length}/></dl>
      <section className="card"><header><h2>Belum dibayar</h2></header>${open.length ? html`<ul className="list">${open.map((b) => html`<li className="baris-link" key=${b.id}><span className="t"><span>${b.due}</span><small>${periodName(b.p)}${billNote(b) ? ` · ${billNote(b)}` : ''}</small></span>${b.amount === null ? html`<span className="muted">menunggu meter</span>` : html`<b>${rp(L.left(b))}</b>`}</li>`)}</ul>` : html`<p className="foot">Tidak ada yang menunggu dibayar.</p>`}</section>
      <section className="card"><header><h2>Riwayat kuitansi</h2></header>${slips.length ? html`<ul className="list">${slips.map((r) => html`<li key=${r.no}><a className="baris-link" href=${`#/kuitansi/${r.no}`}><span className="t"><span className="mono">${noText(r.no)}</span><small>${dateText(r.on)}${r.void ? ' · dibatalkan' : ''}</small></span><b className=${r.void ? 'muted' : ''}>${rp(r.total)}</b><${Icon} n="right"/></a></li>`)}</ul>` : html`<p className="foot">Belum pernah membayar.</p>`}</section>
    </div>
    <div className="d-foot"><div className="acts"><${Btn} kind="primary" size="lg" disabled=${!s.can.length} href=${s.can.length ? `#/tagihan/${h.id}` : undefined}>${s.can.length ? `Terima pembayaran` : 'Tidak ada yang bisa dibayar'}<//></div></div>
    ${edit && html`<${HouseForm} h=${h} onClose=${() => setEdit(false)} onSaved=${() => toast('Data warga disimpan.')}/>`}`}<//>`;
}

function Warga({ arg }) {
  const house = arg && arg !== 'baru' && L.house(arg), q = mem.wq.trim();
  const F = [['active', 'Aktif', (h) => h.active], ['off', 'Tidak aktif', (h) => !h.active], ['all', 'Semua', () => true]];
  const pick = F.find((f) => f[0] === mem.wf) || F[2], l = L.houses.filter((h) => (q ? hit(h, q) : pick[2](h)));
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Warga</h1><p>${L.houses.filter((h) => h.active).length} rumah aktif</p></div><${Btn} kind="primary" icon="plus" href="#/warga/baru">Tambah warga<//></div>
    <section className="card" aria-label="Daftar warga"><div className="tools"><${Seg} label="Saring warga" value=${q ? null : mem.wf} options=${F.map(([k, n, f]) => [k, n, L.houses.filter(f).length])} onPick=${(k) => { mem.wf = k; mem.wq = ''; bump(); }}/>
      <label className="search"><span className="sr">Cari warga</span><${Icon} n="search"/><input className="input" type="search" autoComplete="off" placeholder="Cari rumah, nama, telepon" value=${mem.wq} onInput=${(e) => { mem.wq = e.target.value; bump(); }}/></label></div>
      ${l.length ? html`<table className="tabel"><thead><tr><th scope="col">Rumah</th><th scope="col">Kepala keluarga</th><th scope="col">Telepon</th><th scope="col">Status</th><th scope="col" className="r">Harus dibayar</th></tr></thead><tbody>${l.map((h) => { const s = L.state(h), st = houseStatus(h, s); return html`<tr key=${h.id} data-go aria-selected=${arg === h.id} onClick=${(e) => { if (!e.target.closest('a')) go(`#/warga/${h.id}`); }}>
        <td className="m-lead"><${Plate} no=${h.no}/></td><td className="m-main"><a className="nama" href=${`#/warga/${h.id}`}>${h.name}</a><span className="kecil sm-only">${h.active ? st.text : 'Tidak aktif'}</span></td><td className="mono">${h.phone || '–'}</td><td><${Pill} kind=${h.active ? st.kind : 'none'}>${h.active ? st.text : 'Tidak aktif'}<//></td><td className="r m-end">${s.due ? rp(s.due) : html`<span className="muted">–</span>`}</td></tr>`; })}</tbody></table><p className="foot" role="status">${plural(l.length, 'rumah')}</p>`
      : html`<${Empty} icon="users" title=${L.houses.length ? 'Tidak ada warga yang cocok' : 'Belum ada warga'} action=${html`<${Btn} href="#/warga/baru" icon="plus">Tambah warga<//>`}>${L.houses.length ? 'Periksa ejaan nama atau nomor rumah.' : 'Data rumah menjadi dasar setiap tagihan.'}<//>`}</section>
    ${arg === 'baru' && html`<${HouseForm} onClose=${() => go('#/warga')} onSaved=${(id) => { toast('Warga ditambahkan.'); go(`#/warga/${id}`); }}/>`}
    ${house && html`<${HouseSheet} key=${house.id} h=${house}/>`}`;
}

// Pembayaran, kuitansi, meter, laporan, pengaturan.

/* ── Lembar kuitansi ── */
function Paper({ r, draft }) {
  const months = [...new Set(r.items.map((x) => x.p))].sort();
  return html`<article className=${cx('paper', r.void && 'void')} aria-label=${draft ? 'Pratinjau kuitansi' : `Kuitansi ${noText(r.no)}`}>
    <header><div><b>${L.rt.name}</b><small>${L.rt.place}</small></div><div className="right"><b className="mono">${draft ? 'DRAF' : noText(r.no)}</b><small>${draft ? 'Belum diterbitkan' : 'Kuitansi'}</small></div></header>
    ${r.void && html`<span className="stamp">BATAL</span>`}
    <p className="total">${rp(r.total)}</p><p className="says">${terbilang(r.total)}</p>
    <p style=${{ marginTop: 12 }}>Dari <b>${r.name}</b>, rumah ${r.houseNo}</p>
    ${months.map((m) => html`<div key=${m}><h3>${periodName(m)}</h3>${r.items.filter((x) => x.p === m).map((x) => html`<div className="item" key=${x.bill}><span>${x.due}<span className="ket">${[x.left > 0 && `cicilan, sisa ${rp(x.left)}`, x.note].filter(Boolean).join(' · ')}</span></span><span>${rp(x.amount)}</span></div>`)}</div>`)}
    <div className="sum"><span>Jumlah</span><span className="num">${rp(r.total)}</span></div>
    ${!draft && html`<p className="ket" style=${{ marginTop: 12 }}>Diterima ${tanggalPanjang(r.on)} oleh ${r.by}${r.at !== r.on ? `, dicatat ${dateText(r.at)}` : ''}.${r.late ? ` Terlambat dicatat: ${r.late}.` : ''}</p>`}
    ${r.void && html`<p className="ket">Dibatalkan ${dateText(r.void.at)} oleh ${r.void.by}: ${r.void.reason}</p>`}
    ${r.dates?.map((d) => html`<p className="ket" key=${d.at + d.from}>Tanggal diubah dari ${dateText(d.from)}: ${d.reason}</p>`)}
  </article>`;
}
function SlipActions({ r }) {
  return html`<div className="row"><${Btn} size="sm" icon="download" onClick=${() => { unduhKuitansi(r); toast(`Kuitansi ${noText(r.no)} diunduh.`); }}>Unduh PDF<//><${Btn} size="sm" icon="print" onClick=${() => print()}>Cetak<//><${Btn} size="sm" icon="copy" onClick=${async () => { const m = await salinKuitansi(r); if (m) toast(m); }}>Salin teks<//></div>`;
}

/* ── Pembayaran ── */
const Steps = ({ n }) => html`<ol className="steps" aria-label="Langkah">${['Jumlah', 'Periksa', 'Kuitansi'].map((t, i) => html`<li key=${t} data-done=${i <= n ? '' : null} aria-current=${i === n ? 'step' : null}>${t}</li>`)}</ol>`;
function neighbours(h) {
  const l = queue().map((x) => x.h), i = l.findIndex((x) => x.id === h.id);
  return i < 0 ? [null, nextHouse(h.id)] : [l[i - 1], l[i + 1]];
}

function PaySheet({ h }) {
  const segar = () => (mem.fresh && L.receipt(mem.fresh).h === h.id ? mem.fresh : null);
  const [step, setStep] = useState('isi'), [no, setNo] = useState(segar), fresh = segar();
  const pay = payOf(h), st = houseStatus(h, pay.s), [prev, next] = neighbours(h), after = nextHouse(h.id), sending = mem.sending === h.id;
  // Kuitansi bisa muncul saat lembar terbuka, misalnya setelah pembayaran yang belum pasti diperiksa.
  useEffect(() => { if (fresh) { mem.fresh = null; if (fresh !== no) { setNo(fresh); setStep('isi'); } } }, [fresh, no]);
  useEffect(() => () => { mem.note = null; mem.was = null; }, []);
  const at = no ? 2 : step === 'periksa' ? 1 : 0;
  const issued = (r) => { mem.fresh = null; setNo(r.no); setStep('isi'); bump(); };
  return html`<${Modal} kind="sheet" label=${`Pembayaran rumah ${h.no}`} locked=${sending} onClose=${() => go('#/tagihan')}>${(close) => html`
    <${Head} lead=${html`<${Plate} no=${h.no} lg/>`} title=${h.name} sub=${h.phone} onClose=${close}>
      ${at === 0 && html`<${Btn} kind="ghost" size="sm" icon="left" label="Rumah sebelumnya di daftar" disabled=${!prev} onClick=${() => go(`#/tagihan/${prev.id}`)}/><${Btn} kind="ghost" size="sm" icon="right" label="Rumah berikutnya di daftar" disabled=${!next} onClick=${() => go(`#/tagihan/${next.id}`)}/>`}<//>
    <${Steps} n=${at}/>
    ${no ? html`<${Issued} r=${L.receipt(no)} h=${h} next=${after && after.id !== h.id ? after : null} again=${() => { setNo(null); setStep('isi'); }} close=${close}/>`
    : step === 'periksa' ? html`<${Review} pay=${pay} onBack=${() => setStep('isi')} onDone=${issued}/>`
    : st.kind === 'unsure' ? html`<div className="d-body langkah"><${Note} kind="bad"><b>${rp(L.wait.total)} belum pasti tercatat.</b> Jangan terima uang lagi. Tagihan rumah ini terkunci sampai diperiksa.<//><${Btn} kind="primary" size="lg" onClick=${() => { const r = settle(); if (r) issued(r); }}>Periksa sekarang<//></div>`
    : html`<${Entry} h=${h} pay=${pay} onNext=${() => setStep('periksa')}/>`}`}<//>`;
}

function Entry({ h, pay, onNext, autoFocus = true }) {
  const { s, d } = pay, w = L.wait;
  const changed = Object.keys(mem.was || {}).map((k) => L.bills.find((b) => b.id === k)).filter((b) => b.h === h.id && pay.was(b) !== null);
  const note = w ? html`<${Note} kind="bad"><b>Rumah ${L.house(w.h).no}, ${rp(w.total)}: belum pasti tercatat.</b> Rumah ${h.no} menunggu sampai rumah ${L.house(w.h).no} diperiksa.<//>`
    : changed.length ? html`<${Note} kind="bad"><b>Tagihan berubah.</b> ${changed.map((b) => `${b.due} ${periodShort(b.p)} dari ${rp(pay.was(b))} menjadi ${rp(L.left(b))}`).join(', ')}. Uang yang diterima tetap ${rp(pay.total)}.<//>`
    : mem.note?.h === h.id && html`<${Note} kind="warn">${mem.note.text}<//>`;
  const empty = s.open.find((b) => b.amount === null);
  const slips = [...L.receipts].reverse().filter((x) => x.h === h.id).slice(0, 3);
  const history = slips.length > 0 && html`<section className="card"><header><h2>Kuitansi rumah ini</h2></header><ul className="list">${slips.map((x) => html`<li key=${x.no}><a className="baris-link" href=${`#/kuitansi/${x.no}`}><span className="t"><span className="mono">${noText(x.no)}</span><small>${dateShort(x.on)}${x.void ? ' · dibatalkan' : ''}</small></span><b>${rp(x.total)}</b></a></li>`)}</ul></section>`;
  if (!pay.able.length) return html`<div className="d-body langkah">${note}<${Empty} icon=${s.meter ? 'drop' : 'check'} title=${s.kind === 'paid' ? 'Sudah lunas' : s.meter ? 'Menunggu meter' : 'Tidak ada tagihan'} action=${empty && html`<${Btn} href=${`#/meter/${empty.id}`}>Isi meter ${periodName(empty.p)}<//>`}>${s.kind === 'paid' ? `Semua tagihan sampai ${periodName(L.period)} sudah dibayar.` : s.meter ? 'Tagihan air belum bisa dihitung.' : 'Tidak ada yang perlu dibayar rumah ini.'}<//>${history}</div>`;
  const cash = d.cash ?? (pay.total ? num(pay.total) : ''), typed = parseRupiah(cash), broken = d.cash && Number.isNaN(typed), over = d.cash && !broken ? Math.max(0, typed - pay.total) : 0, none = !pay.total && !broken && !over;
  const write = (t) => { d.manual = false; d.cash = t; const n = parseRupiah(t); pay.allocate(Number.isNaN(n) ? 0 : n); };
  const touch = (f) => { d.manual = true; delete d.cash; f(); };
  const left = Math.max(0, s.due - pay.chosen.filter((b) => !L.isAhead(b) && !pay.problem(b)).reduce((a, b) => a + pay.value(b), 0));
  const skipped = d.manual && pay.chosen.some((b) => pay.able.some((x) => x.p < b.p && !pay.chosen.includes(x)));
  const quick = [['Semua', s.due], ...(s.lateDue && s.lateDue < s.due ? [['Tunggakan saja', s.lateDue]] : [])];
  const msg = broken ? 'Tulis seperti 200.000. Titik untuk ribuan.' : over ? `Lebih ${rp(over)}. Kembalikan, atau kurangi jumlahnya.` : none ? 'Isi jumlah uang, atau centang tagihannya.' : skipped ? 'Sesuai centang. Ada tagihan lebih lama belum ikut dibayar.' : d.manual ? 'Sesuai tagihan yang dicentang.' : 'Dibagikan ke tagihan tertua dahulu.';
  const rows = [...s.open, ...pay.able.filter((b) => L.isAhead(b))];
  return html`<form className="d-wrap" noValidate onSubmit=${(e) => { e.preventDefault(); if (pay.ready && !over && !broken && !w) onNext(); else document.getElementById('uang').focus(); }}>
    <div className="d-body langkah">${note}
      <div className="field"><label htmlFor="uang">Uang diterima</label><div className="money" data-bad=${broken || over ? '' : null}><span aria-hidden="true">Rp</span><input id="uang" autoFocus=${autoFocus} inputMode="numeric" autoComplete="off" value=${cash} disabled=${!!w} aria-invalid=${!!(broken || over)} aria-describedby="uang-msg" onInput=${(e) => write(e.target.value)} onBlur=${() => { if (d.cash && !Number.isNaN(typed)) { d.cash = num(typed); bump(); } }}/></div>
        <p id="uang-msg" className=${broken || over ? 'err' : 'hint'} role="status">${msg}</p>
        ${!w && html`<div className="chips">${quick.map(([t, n]) => html`<button type="button" className="chip" key=${t} aria-pressed=${!over && pay.total === n} onClick=${() => write(num(n))}>${t}<b>${rp(n)}</b></button>`)}</div>`}</div>
      ${pay.periods.map((p) => html`<fieldset className="bulan" key=${p}><legend>${periodName(p)}${L.isLate({ p }) ? html`<${Pill} kind="late">Tunggakan<//>` : L.isAhead({ p }) && html`<${Pill}>Bulan depan<//>`}</legend>
        ${rows.filter((b) => b.p === p).map((b) => { const meter = b.amount === null, on = !meter && pay.picked(b), v = on ? pay.value(b) || 0 : 0, part = on && v < L.left(b);
          return html`<label className="tagih" key=${b.id}><input type="checkbox" className="check" checked=${on} disabled=${meter} onChange=${() => touch(() => pay.toggle(b))}/>
            <span className="t">${b.due}<small>${meter ? 'Meter belum diisi' : [billNote(b), b.paid && `sudah dibayar ${rp(b.paid)}`].filter(Boolean).join(' · ')}</small></span>
            <span className="v">${meter ? '–' : on ? rp(v) : html`<span className="muted">${rp(L.left(b))}</span>`}${part && html`<small>dari ${rp(L.left(b))}</small>`}</span>
            ${part && html`<span className="isi-bar" aria-hidden="true"><i style=${{ width: `${(v / L.left(b)) * 100}%` }}></i></span>`}</label>`; })}</fieldset>`)}
      ${empty && html`<p><a className="link" href=${`#/meter/${empty.id}`}>Isi meter ${periodName(empty.p)}</a></p>`}${history}</div>
    <div className="d-foot">
      <div className="pair"><span className="muted">Sisa setelah dibayar</span><span className="num">${rp(left)}</span></div>
      <div className="pair"><span>Dibayar sekarang</span><b>${rp(pay.total)}</b></div>
      <div className="acts"><button type="submit" className="btn primary lg" disabled=${!pay.ready || over > 0 || !!broken || !!w}>Periksa kuitansi</button></div></div></form>`;
}

function Review({ pay, onBack, onDone }) {
  const x = useSend(pay, onDone), { phase, snap } = x, err = phase === 'unsure' ? UNSURE : x.err, born = useRef(Date.now()), late = pay.shut;
  const [rest] = useState(() => ({ n: pay.rest.reduce((a, r) => a + (r.left || 0), 0), t: restText(pay.rest) }));
  const needReason = late && phase === 'ready' && err;
  useEffect(() => { if (needReason) document.getElementById('telat')?.focus(); }, [needReason]);
  return html`<div className="d-body langkah">
      ${err && !needReason && html`<${Note} kind="bad">${err}<//>`}
      ${pay.warn.map((w) => html`<${Note} kind="warn" key=${w}>${w}<//>`)}
      <div className="sunk"><${Paper} draft r=${{ ...snap, items: snap.items }}/></div>
      ${rest.t.length > 0 && html`<p className="muted">Setelah ini masih terutang ${rest.n ? html`<b className="num">${rp(rest.n)}</b>: ` : ''}${brief(rest.t)}.</p>`}
    </div>
    <div className="d-foot">
      <div className="field"><span className="label" aria-hidden="true">Tanggal uang diterima</span><${PilihTanggal} cls="input" on=${pay.d.on} kunci=${phase !== 'ready'} onUbah=${(v) => { x.clearErr(); pay.setOn(v); }}/></div>
      ${late && html`<${Field} id="telat" label=${`Buku ${periodName(monthOf(pay.d.on))} sudah ditutup. Mengapa terlambat dicatat?`} error=${needReason ? err : ''} hint="Uang ini dibukukan di bulan berjalan."><textarea className="input" id="telat" value=${pay.d.late} disabled=${phase !== 'ready'} aria-invalid=${!!needReason} onInput=${(e) => { x.clearErr(); pay.setLate(e.target.value); }}></textarea><//>`}
      <div className="acts">${phase === 'unsure' ? html`<${Btn} kind="primary" size="lg" onClick=${() => { const r = settle(); if (r) onDone(r); else onBack(); }}>Periksa sekarang<//>`
        : phase === 'refused' ? html`<${Btn} kind="primary" size="lg" onClick=${onBack}>Periksa lagi tagihannya<//>`
        : html`<${Btn} size="lg" disabled=${phase === 'sending'} onClick=${() => { if (Date.now() - born.current > 450) onBack(); }}>Ubah<//><${Btn} kind="primary" size="lg" disabled=${!x.armed || phase !== 'ready'} aria-busy=${phase === 'sending'} onClick=${x.send}>${phase === 'sending' ? 'Mencatat…' : `Terima ${rp(snap.total)}`}<//>`}</div></div>`;
}

function Issued({ r, h, next, again, close }) {
  const armed = useArmed(), rest = owed(h), due = L.state(h).due;
  return html`<div className="d-body langkah">
      <div className="done" role="status"><span className="tick"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><div><h2>${rp(r.total)} tercatat</h2><p className="muted">Kuitansi ${noText(r.no)} untuk rumah ${r.houseNo}</p></div></div>
      <div className="sunk"><${Paper} r=${r}/></div><${SlipActions} r=${r}/>
      <p className="muted">${rest.length ? html`Rumah ${h.no} masih terutang ${due ? html`<b className="num">${rp(due)}</b>: ` : ''}${brief(rest)}.` : `Rumah ${h.no} sekarang lunas.`}</p></div>
    <div className="d-foot"><div className="acts">${rest.length > 0 ? html`<${Btn} size="lg" onClick=${again}>Bayar lagi<//>` : html`<${Btn} size="lg" onClick=${() => close()}>Selesai<//>`}
      ${next && html`<${Btn} kind="primary" size="lg" aria-disabled=${!armed} onClick=${() => { if (armed) go(`#/tagihan/${next.id}`); }}>Lanjut ke rumah ${next.no}<//>`}</div></div>`;
}

/* ── Kuitansi ── */
function VoidDialog({ r, onClose }) {
  const [why, setWhy] = useState(''), [err, setErr] = useState(''), armed = useArmed();
  return html`<${Modal} label=${`Batalkan kuitansi ${noText(r.no)}`} onClose=${onClose}>${(close) => html`<form className="d-wrap" noValidate onSubmit=${(e) => { e.preventDefault(); if (!armed) return; try { L.void(r.no, why); delete mem.draft[r.h]; bump(); close(); toast(`Kuitansi ${noText(r.no)} dibatalkan.`); } catch (x) { setErr(x.message); document.getElementById('alasan').focus(); } }}>
    <${Head} title=${`Batalkan kuitansi ${noText(r.no)}?`} onClose=${close}/>
    <div className="d-body"><p>${rp(r.total)} dari rumah ${r.houseNo} akan dihitung belum dibayar lagi. Kuitansi tetap tersimpan sebagai batal, dan nomornya tidak dipakai ulang.</p>
      ${L.isClosed(r.booked) && html`<${Note} kind="warn">Buku ${periodName(r.booked)} sudah ditutup. Koreksinya tercatat di ${periodName(monthOf(TODAY))}.<//>`}
      <${Field} id="alasan" label="Alasan pembatalan" error=${err} hint="Minimal 5 huruf. Tercatat bersama nama Anda."><textarea className="input" id="alasan" autoFocus value=${why} aria-invalid=${!!err} onInput=${(e) => { setWhy(e.target.value); setErr(''); }}></textarea><//></div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>Jangan batalkan<//><button type="submit" className="btn danger solid" disabled=${!armed}>Batalkan kuitansi</button></div></div></form>`}<//>`;
}
function DateDialog({ r, onClose }) {
  const [on, setOn] = useState(r.on), [why, setWhy] = useState(''), [err, setErr] = useState('');
  return html`<${Modal} label="Ubah tanggal terima" onClose=${onClose}>${(close) => html`<form className="d-wrap" noValidate onSubmit=${(e) => { e.preventDefault(); try { L.redate(r.no, on, why); bump(); close(); toast('Tanggal terima diubah.'); } catch (x) { setErr(x.message); } }}>
    <${Head} title="Ubah tanggal terima" sub=${`Kuitansi ${noText(r.no)}`} onClose=${close}/>
    <div className="d-body"><${PilihTanggal} cls="input" id="ubah" on=${on} onUbah=${(v) => { setOn(v); setErr(''); }}/><${Field} id="sebab" label="Alasan perubahan" error=${err}><textarea className="input" id="sebab" value=${why} aria-invalid=${!!err} onInput=${(e) => { setWhy(e.target.value); setErr(''); }}></textarea><//></div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>Batal<//><button type="submit" className="btn primary">Simpan tanggal</button></div></div></form>`}<//>`;
}
function ReceiptSheet({ r }) {
  const [dlg, setDlg] = useState(null), h = L.house(r.h), rest = owed(h), stuck = L.isClosed(r.booked) || r.late;
  return html`<${Modal} kind="sheet" label=${`Kuitansi ${noText(r.no)}`} onClose=${() => go('#/kuitansi')}>${(close) => html`<${Head} title=${`Kuitansi ${noText(r.no)}`} sub=${`${r.name} · rumah ${r.houseNo}`} onClose=${close}><${Pill} kind=${r.void ? 'void' : 'paid'}>${r.void ? 'Dibatalkan' : 'Berlaku'}<//><//>
    <div className="d-body">
      ${r.void && html`<${Note} kind="warn">${rest.length ? html`Rumah ${r.houseNo} kini terutang: ${brief(rest)}.` : `Rumah ${r.houseNo} tidak punya tagihan terbuka.`} ${rest.length > 0 && html`<a className="link" href=${`#/tagihan/${r.h}`}>Terima pembayaran</a>`}<//>`}
      <div className="sunk"><${Paper} r=${r}/></div><${SlipActions} r=${r}/></div>
    ${!r.void && html`<div className="d-foot">${stuck && html`<p className="hint">Buku ${periodName(r.booked)} sudah ditutup, jadi tanggalnya terkunci.</p>`}<div className="acts"><${Btn} disabled=${stuck} onClick=${() => setDlg('date')}>Ubah tanggal<//><span className="grow"></span><${Btn} kind="danger" onClick=${() => setDlg('void')}>Batalkan kuitansi<//></div></div>`}
    ${dlg === 'void' && html`<${VoidDialog} r=${r} onClose=${() => setDlg(null)}/>`}${dlg === 'date' && html`<${DateDialog} r=${r} onClose=${() => setDlg(null)}/>`}`}<//>`;
}
function Kuitansi({ arg }) {
  const F = [['all', 'Semua', () => true], ['ok', 'Berlaku', (r) => !r.void], ['void', 'Dibatalkan', (r) => !!r.void]];
  const [max, setMax] = useState(40), q = mem.rq.trim(), all = [...L.receipts].reverse(), l = all.filter((r) => (q ? hitSlip(r, q) : (F.find((f) => f[0] === mem.rf) || F[0])[2](r))), one = arg && L.receipt(+arg);
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Kuitansi</h1><p>${plural(all.length, 'kuitansi')}, nomor berlanjut dan tidak pernah dipakai ulang</p></div></div>
    <section className="card" aria-label="Daftar kuitansi"><div className="tools"><${Seg} label="Saring kuitansi" value=${q ? null : mem.rf} options=${F.map(([k, n, f]) => [k, n, all.filter(f).length])} onPick=${(k) => { mem.rf = k; mem.rq = ''; setMax(40); bump(); }}/>
      <label className="search"><span className="sr">Cari kuitansi</span><${Icon} n="search"/><input className="input" type="search" autoComplete="off" placeholder="Cari nomor, rumah, nama" value=${mem.rq} onInput=${(e) => { mem.rq = e.target.value; setMax(40); bump(); }}/></label></div>
      ${l.length ? html`<table className="tabel"><thead><tr><th scope="col">Nomor</th><th scope="col">Diterima dari</th><th scope="col">Tanggal</th><th scope="col">Untuk</th><th scope="col">Status</th><th scope="col" className="r">Jumlah</th></tr></thead><tbody>${l.slice(0, max).map((r) => html`<tr key=${r.no} data-go aria-selected=${arg === String(r.no)} onClick=${(e) => { if (!e.target.closest('a')) go(`#/kuitansi/${r.no}`); }}>
        <td className="m-lead"><a className="mono link" href=${`#/kuitansi/${r.no}`}>${noText(r.no)}</a></td><td className="m-main"><span className="nama">${r.name}</span><span className="kecil">Rumah ${r.houseNo}<span className="sm-only">${dateShort(r.on)}${r.void ? ' · dibatalkan' : ''}</span></span></td><td>${dateText(r.on)}</td><td className="muted">${[...new Set(r.items.map((x) => periodShort(x.p)))].join(', ')}</td><td><${Pill} kind=${r.void ? 'void' : 'paid'}>${r.void ? 'Dibatalkan' : 'Berlaku'}<//></td><td className="r m-end">${r.void ? html`<s>${rp(r.total)}</s>` : html`<b>${rp(r.total)}</b>`}</td></tr>`)}</tbody></table>
        <p className="foot" role="status">${Math.min(max, l.length)} dari ${plural(l.length, 'kuitansi')} ${l.length > max && html`<button type="button" className="link" onClick=${() => setMax(max + 40)}>Tampilkan 40 lagi</button>`}</p>`
      : html`<${Empty} icon="receipt" title=${all.length ? 'Tidak ada kuitansi yang cocok' : 'Belum ada kuitansi'} action=${all.length ? html`<${Btn} onClick=${() => { mem.rq = ''; mem.rf = 'all'; bump(); }}>Tampilkan semua<//>` : html`<${Btn} href="#/tagihan">Buka tagihan<//>`}>${all.length ? 'Periksa nomor atau nama.' : 'Kuitansi terbit setiap kali pembayaran dicatat.'}<//>`}</section>
    ${one && html`<${ReceiptSheet} key=${one.no} r=${one}/>`}`;
}

/* ── Meter air ── */
function MeterRow({ b, focus, onSaved }) {
  const h = L.house(b.h), prev = L.prevMeter(b), k = mem.drafts[b.id] ??= {}, d = { open: k.open ?? (b.open === null ? '' : String(b.open)), close: k.close ?? '' };
  const [err, setErr] = useState(''), [ask, setAsk] = useState(null), o = parseMeter(d.open), c = parseMeter(d.close), ok = Number.isInteger(o) && Number.isInteger(c) && c >= o;
  const notes = ok && c - o <= 1000 ? L.meterNotes(b, o, c) : [], sure = ask === `${o}:${c}` && notes.length > 0;
  const submit = (e) => {
    e.preventDefault(); setErr('');
    if (d.open === '' || d.close === '') { setErr('Isi angka awal dan angka akhir.'); return; }
    if (notes.length && !sure) { setAsk(`${o}:${c}`); return; }
    try { const x = L.saveMeter(b.id, o, c); delete mem.drafts[b.id]; delete mem.draft[b.h]; onSaved(b.id); bump(); toast(`Rumah ${h.no}: ${num(c - o)} ${b.unit}, ${rp(x.amount)}.`, [`#/meter/${b.id}`, 'Betulkan']); }
    catch (x) { setErr(x.message); }
  };
  const field = (key, label) => html`<div><label className="sr" htmlFor=${`m-${key}-${b.id}`}>${label}, rumah ${h.no}</label><input className="input num" id=${`m-${key}-${b.id}`} data-meter=${key} inputMode="numeric" autoComplete="off" placeholder=${label} value=${d[key]} aria-invalid=${!!err} onInput=${(e) => { k[key] = e.target.value; setErr(''); setAsk(null); bump(); }}/></div>`;
  return html`<form className="meter-row" noValidate data-row=${b.id} data-focus=${focus ? '' : null} onSubmit=${submit} onKeyDown=${(e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); }}>
    <div className="who"><${Plate} no=${h.no}/><div><span>${h.name}</span><small>${periodName(b.p)}${prev && prev.close !== null ? ` · bulan lalu ${num(prev.close - prev.open)} ${b.unit}` : ''}</small></div></div>
    ${b.open === null ? field('open', 'Angka awal') : html`<div><span className="num">${num(b.open)}</span><small>angka awal</small></div>`}
    ${field('close', 'Angka akhir')}
    <div aria-live="polite">${ok ? html`<b className="num">${num(c - o)} ${b.unit}</b><small>${rp((c - o) * b.rate)}</small>` : d.close && Number.isInteger(c) && c < o ? html`<span className="err">Lebih kecil dari awal</span>` : html`<span className="muted">–</span>`}</div>
    <button type="submit" className=${cx('btn', sure ? 'danger' : 'primary')}>${sure ? 'Ya, simpan' : 'Simpan'}</button>
    ${err && html`<div className="note bad" role="alert"><${Icon} n="alert"/><div>${err}</div></div>`}
    ${sure && html`<div className="note warn" role="alert"><${Icon} n="alert"/><div>${notes.join(' ')} Periksa angkanya, lalu tekan sekali lagi bila benar.</div></div>`}
  </form>`;
}
function FixDialog({ b, onClose }) {
  const h = L.house(b.h), [v, setV] = useState({ open: String(b.open), close: String(b.close), why: '' }), [err, setErr] = useState(''), locked = b.paid > 0;
  const input = (k, label) => html`<${Field} id=${`f-${k}`} label=${label}><input className="input num" id=${`f-${k}`} inputMode="numeric" value=${v[k]} onInput=${(e) => { setV({ ...v, [k]: e.target.value }); setErr(''); }}/><//>`;
  return html`<${Modal} label=${`Meter rumah ${h.no}`} onClose=${onClose}>${(close) => html`<form className="d-wrap" noValidate onSubmit=${(e) => { e.preventDefault(); try { const x = L.fixMeter(b.id, parseMeter(v.open), parseMeter(v.close), v.why); delete mem.draft[b.h]; bump(); close(); toast(`Meter rumah ${h.no} diubah, ${rp(x.amount)}.`); } catch (x) { setErr(x.message); } }}>
    <${Head} title=${locked ? `Meter rumah ${h.no}` : `Betulkan meter rumah ${h.no}`} sub=${`${h.name} · ${periodName(b.p)}`} onClose=${close}/>
    <div className="d-body">${locked ? html`<p className="num"><b>${billNote(b)}</b> = ${rp(b.amount)}</p><${Note} kind="warn"><b>Terkunci karena sudah dibayar.</b> Batalkan kuitansinya dahulu: ${L.receiptsOf(b).map((r) => html`<a className="link" key=${r.no} href=${`#/kuitansi/${r.no}`}>${noText(r.no)}</a> `)}<//>`
      : html`${input('open', 'Angka awal')}${input('close', 'Angka akhir')}<${Field} id="f-why" label="Alasan perubahan" error=${err}><textarea className="input" id="f-why" value=${v.why} aria-invalid=${!!err} onInput=${(e) => { setV({ ...v, why: e.target.value }); setErr(''); }}></textarea><//>`}
      ${b.log?.map((x, i) => html`<p className="hint" key=${i}>Sebelumnya ${num(x.open)} → ${num(x.close)} (${rp(x.amount)}), diubah ${dateText(x.at)}: ${x.reason}</p>`)}</div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>${locked ? 'Tutup' : 'Batal'}<//>${!locked && html`<button type="submit" className="btn primary">Simpan perubahan</button>`}</div></div></form>`}<//>`;
}
function Meter({ arg }) {
  const [tab, setTab] = useState('todo'), [q, setQ] = useState(''), month = L.period, unread = L.unread(), water = L.bills.filter((b) => b.unit && b.p === month), filled = water.filter((b) => b.close !== null);
  const target = arg && L.bills.find((b) => b.id === arg), fix = target && target.close !== null ? target : null;
  const found = (b) => { const h = L.house(b.h); return !q.trim() || hit(h, q); };
  const todo = unread.filter(found), done = filled.filter(found);
  useEffect(() => { if (target && target.close === null) { setTab('todo'); setQ(''); setTimeout(() => { const el = document.querySelector(`[data-row="${arg}"] [data-meter]`); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); }, 30); } }, [arg, target]);
  // Setelah tersimpan, fokus pindah ke baris berikutnya supaya bisa terus mengetik.
  const next = (id) => { const i = todo.findIndex((b) => b.id === id), n = todo[i + 1] || todo[i - 1]; if (n) setTimeout(() => document.querySelector(`[data-row="${n.id}"] [data-meter]`)?.focus(), 30); };
  if (!water.length) return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Meter air</h1></div></div><section className="card"><${Empty} icon="drop" title="Belum ada meter" action=${html`<${Btn} href="#/pengaturan">Atur iuran<//>`}>Meter muncul setelah tagihan air dibuat.<//></section>`;
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Meter air</h1><p>${periodName(month)} · ${filled.length} dari ${water.length} rumah terisi</p></div></div>
    <${Bar} v=${filled.length} of=${water.length} label=${`${filled.length} dari ${water.length} meter terisi`}/>
    <section className="card" aria-label="Pencatatan meter"><div className="tools"><${Seg} label="Saring meter" value=${tab} options=${[['todo', 'Belum diisi', unread.length], ['done', 'Sudah diisi', filled.length]]} onPick=${setTab}/>
      <label className="search"><span className="sr">Cari rumah</span><${Icon} n="search"/><input className="input" type="search" autoComplete="off" placeholder="Cari rumah atau nama" value=${q} onInput=${(e) => setQ(e.target.value)}/></label></div>
      ${tab === 'todo' ? (todo.length ? html`<div>${todo.map((b) => html`<${MeterRow} key=${b.id} b=${b} focus=${b.id === arg} onSaved=${next}/>`)}</div><p className="foot">Ketik angka akhir, lalu tekan Enter. Fokus pindah ke rumah berikutnya.</p>` : html`<${Empty} icon="check" title=${q ? 'Tidak ada yang cocok' : 'Semua meter terisi'} action=${html`<${Btn} href="#/tagihan">Lanjut ke tagihan<//>`}>${q ? 'Periksa nomor rumah.' : 'Tagihan air bulan ini sudah bisa dibayar.'}<//>`)
      : done.length ? html`<table className="tabel"><thead><tr><th scope="col">Rumah</th><th scope="col">Kepala keluarga</th><th scope="col" className="r">Awal</th><th scope="col" className="r">Akhir</th><th scope="col" className="r">Pemakaian</th><th scope="col" className="r">Tagihan</th><th scope="col"><span className="sr">Tindakan</span></th></tr></thead><tbody>${done.map((b) => { const h = L.house(b.h); return html`<tr key=${b.id} data-go onClick=${() => go(`#/meter/${b.id}`)}><td className="m-lead"><${Plate} no=${h.no}/></td><td className="m-main"><span className="nama">${h.name}</span><span className="kecil sm-only">${billNote(b)}</span></td><td className="r">${num(b.open)}</td><td className="r">${num(b.close)}</td><td className="r">${num(b.close - b.open)} ${b.unit}</td><td className="r m-end"><b>${rp(b.amount)}</b></td><td className="right"><a className="btn sm ghost" href=${`#/meter/${b.id}`} onClick=${(e) => e.stopPropagation()}>${b.paid ? html`<${Icon} n="lock"/>Terkunci` : 'Betulkan'}</a></td></tr>`; })}</tbody></table>`
      : html`<${Empty} icon="drop" title="Belum ada yang diisi">Meter yang tersimpan muncul di sini.<//>`}</section>
    ${fix && html`<${FixDialog} key=${fix.id} b=${fix} onClose=${() => go('#/meter')}/>`}`;
}

/* ── Laporan & Tutup Buku ── */
function CloseDialog({ p, onClose }) {
  const [err, setErr] = useState(''), [seen, setSeen] = useState(false), armed = useArmed(), x = L.cash(p), left = L.totals(p).left;
  return html`<${Modal} label=${`Tutup buku ${periodName(p)}`} onClose=${onClose}>${(close) => html`<${Head} title=${`Tutup buku ${periodName(p)}?`} onClose=${close}/><div className="d-body">
      <dl className="stats"><${Stat} label="Uang masuk" value=${rp(x.total)}/><${Stat} label="Kuitansi" value=${x.n}/></dl>
      ${left > 0 && html`<p className="muted">Tagihan ${periodName(p)} yang belum dibayar, ${rp(left)}, tetap bisa ditagih sesudahnya.</p>`}
      <${Note} kind="warn">Buku yang sudah ditutup <b>tidak bisa dibuka lagi</b>. Koreksi sesudahnya tercatat di bulan berjalan.<//>
      <label className="row" style=${{ flexWrap: "nowrap", alignItems: "flex-start" }}><input type="checkbox" className="check" checked=${seen} onChange=${(e) => setSeen(e.target.checked)}/><span>Saya sudah mencocokkan uang dengan jumlah di atas.</span></label>
      ${err && html`<${Note} kind="bad">${err}<//>`}</div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>Belum<//><${Btn} kind="primary" disabled=${!seen || !armed} onClick=${() => { try { L.closeBook(p); bump(); close(); toast(`Buku ${periodName(p)} ditutup.`); } catch (e) { setErr(e.message); } }}>Tutup buku<//></div></div>`}<//>`;
}
function Laporan({ arg }) {
  const now = monthOf(TODAY), months = [...new Set([...L.periods.filter((m) => m <= now), ...L.receipts.map((r) => r.booked), now])].sort();
  const m = mem.lm && months.includes(mem.lm) ? mem.lm : arg === 'tutup' && L.closable ? L.closable : now, [dlg, setDlg] = useState(false);
  useEffect(() => { if (arg === 'tutup') { mem.lm = null; if (L.closable) setDlg(true); bump(); } }, [arg]);
  if (!L.periods.length) return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Laporan</h1></div></div><${EmptyStart}/>`;
  const x = L.cash(m), t = L.periods.includes(m) ? L.totals(m) : null, closed = L.closes.find((c) => c.p === m), arr = L.arrears().sort((a, b) => b.s.lateDue - a.s.lateDue);
  const days = x.days.map((d) => ({ k: d.at, t: String(+d.at.slice(8)), full: `${dateText(d.at)}, ${d.n} kuitansi`, v: d.total }));
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Laporan</h1><p>${periodName(m)} · ${closed ? `ditutup ${dateText(closed.at)}` : 'belum ditutup'}</p></div>
      <div className="row"><${Menu} label="Pilih bulan laporan" trigger=${html`<${Icon} n="calendar"/>${periodName(m)}<${Icon} n="down"/>`} items=${[...months].reverse().map((v) => ({ label: periodName(v), tail: L.isClosed(v) ? 'ditutup' : v === now ? 'berjalan' : 'terbuka', run: () => { mem.lm = v; bump(); } }))}/></div></div>
    <dl className="stats"><${Stat} label="Uang masuk" value=${rp(x.total)} sub="menurut bulan pembukuan"/><${Stat} label="Kuitansi berlaku" value=${x.n}/><${Stat} label="Dibatalkan" value=${x.voided}/><${Stat} label="Koreksi bulan lalu" value=${rp(x.fix ? -x.fix : 0)}/></dl>
    <section className="card" aria-labelledby="h-tutup"><header><div><h2 id="h-tutup">Tutup buku</h2><p>${closed ? `Ditutup ${closed.by} pada ${dateText(closed.at)}: ${rp(closed.total)}, ${closed.n} kuitansi.` : m === now ? 'Bulan berjalan baru bisa ditutup setelah bulannya lewat.' : m === L.closable ? 'Siap ditutup. Cocokkan dulu uang dengan angka di atas.' : L.closable ? `Tutup ${periodName(L.closable)} dahulu.` : 'Belum bisa ditutup.'}</p></div>
      ${closed ? html`<${Pill} kind="paid">Sudah ditutup<//>` : m === L.closable ? html`<${Btn} kind="primary" icon="lock" onClick=${() => setDlg(true)}>Tutup buku ${periodName(m)}<//>` : L.closable ? html`<${Btn} onClick=${() => { mem.lm = L.closable; bump(); }}>Buka ${periodName(L.closable)}<//>` : html`<${Pill}>Terbuka<//>`}</header></section>
    <div className="cols"><div className="stack">
        <section className="card" aria-labelledby="h-hari"><header><h2 id="h-hari">Uang masuk per tanggal terima</h2></header><div className="isi">${days.length ? html`<${BarChart} data=${days} label=${`Uang masuk per tanggal, ${periodName(m)}`}/>` : html`<${Empty} icon="chart" title="Belum ada uang masuk">Pembayaran bulan ini akan muncul di sini.<//>`}</div></section>
        ${t && html`<section className="card" aria-labelledby="h-iuran"><header><div><h2 id="h-iuran">Tagihan ${periodName(m)} per iuran</h2><p>Dihitung dari tagihan bulan itu, kapan pun dibayar.</p></div></header><table className="tabel"><thead><tr><th scope="col">Iuran</th><th scope="col" className="r">Ditagih</th><th scope="col" className="r">Diterima</th><th scope="col" className="r">Belum</th></tr></thead><tbody>${t.dues.map((d) => html`<tr key=${d.id}><td className="m-main"><span className="nama">${d.name}</span><span className="kecil">${d.n} dari ${d.of} lunas</span></td><td className="r">${rp(d.billed)}</td><td className="r">${rp(d.got)}</td><td className="r m-end"><b>${rp(d.left)}</b></td></tr>`)}<tr><td className="m-main"><b>Jumlah</b></td><td className="r">${rp(t.billed)}</td><td className="r">${rp(t.got)}</td><td className="r m-end"><b>${rp(t.left)}</b></td></tr></tbody></table></section>`}
      </div>
      <section className="card" aria-labelledby="h-tunggak"><header><div><h2 id="h-tunggak">Tunggakan saat ini</h2><p>${arr.length ? `${arr.length} rumah, ${rp(arr.reduce((s, a) => s + a.s.lateDue, 0))}` : 'Tidak ada tunggakan'}</p></div></header>${arr.length ? html`<ul className="list">${arr.map(({ h, s }) => html`<li key=${h.id}><a className="baris-link" href=${`#/tagihan/${h.id}`}><${Plate} no=${h.no}/><span className="t"><span>${h.name}</span><small>${lateMonths(s)}${s.meter ? ' · meter belum diisi' : ''}</small></span>${s.lateDue ? html`<b>${rp(s.lateDue)}</b>` : html`<span className="muted">menunggu meter</span>`}</a></li>`)}</ul>` : html`<${Empty} icon="check" title="Semua tepat waktu">Belum ada tagihan yang lewat jatuh tempo.<//>`}</section></div>
    ${dlg && L.closable && html`<${CloseDialog} p=${L.closable} onClose=${() => { setDlg(false); if (arg === 'tutup') go('#/laporan'); }}/>`}`;
}

/* ── Pengaturan ── */
function DueDialog({ d, onClose }) {
  const [v, setV] = useState(() => (d ? { name: d.name, rate: num(d.rate), active: d.active, unit: d.unit } : { name: '', rate: '', active: true, unit: '' })), [err, setErr] = useState({});
  return html`<${Modal} label=${d ? 'Ubah iuran' : 'Tambah iuran'} onClose=${onClose}>${(close) => html`<form className="d-wrap" noValidate onSubmit=${(e) => { e.preventDefault(); const r = L.saveDue(d?.id, v); if (r.errors) { setErr(r.errors); return; } bump(); close(); toast(d ? 'Iuran disimpan.' : 'Iuran ditambahkan.'); }}>
    <${Head} title=${d ? 'Ubah iuran' : 'Tambah iuran'} onClose=${close}/>
    <div className="d-body"><${Field} id="i-name" label="Nama iuran" error=${err.name}><input className="input" id="i-name" autoFocus value=${v.name} aria-invalid=${!!err.name} onInput=${(e) => setV({ ...v, name: e.target.value })}/><//>
      <${Field} id="i-rate" label=${v.unit ? `Tarif per ${v.unit} (Rp)` : 'Tarif per bulan (Rp)'} error=${err.rate} hint="Tarif baru hanya berlaku untuk tagihan yang dibuat sesudahnya."><input className="input num" id="i-rate" inputMode="numeric" value=${v.rate} aria-invalid=${!!err.rate} onInput=${(e) => setV({ ...v, rate: e.target.value })}/><//>
      ${!d && html`<label className="row"><input type="checkbox" className="switch" checked=${!!v.unit} onChange=${(e) => setV({ ...v, unit: e.target.checked ? 'm³' : '' })}/>Dihitung dari meter</label>`}
      <label className="row"><input type="checkbox" className="switch" checked=${v.active} onChange=${(e) => setV({ ...v, active: e.target.checked })}/>Aktif ditagih</label></div>
    <div className="d-foot"><div className="acts"><${Btn} onClick=${() => close()}>Batal<//><button type="submit" className="btn primary">Simpan</button></div></div></form>`}<//>`;
}
function Profile() {
  const [v, setV] = useState({ ...L.rt }), [err, setErr] = useState('');
  const input = (k, label) => html`<${Field} id=${`p-${k}`} label=${label}><input className="input" id=${`p-${k}`} value=${v[k]} onInput=${(e) => { setV({ ...v, [k]: e.target.value }); setErr(''); }}/><//>`;
  return html`<form className="card" noValidate onSubmit=${(e) => { e.preventDefault(); if (!v.name.trim() || !v.officer.trim()) { setErr('Nama RT dan nama petugas wajib diisi.'); return; } L.rt = { name: v.name.trim(), place: v.place.trim(), officer: v.officer.trim() }; bump(); toast('Profil disimpan.'); }}>
    <header><div><h2>Profil RT</h2><p>Tercetak di setiap kuitansi baru.</p></div></header><div className="isi stack" style=${{ maxWidth: 460 }}>${input('name', 'Nama RT')}${input('place', 'Lingkungan')}${input('officer', 'Nama petugas')}${err && html`<p className="err" role="alert">${err}</p>`}<div><button type="submit" className="btn primary">Simpan profil</button></div></div></form>`;
}
function Demo() {
  const [, redraw] = useState(0);
  const pick = (v) => { location.href = v === 'normal' ? location.pathname : `${location.pathname}?data=${v}`; };
  const faults = [['', 'Normal'], ['putus', 'Jawaban hilang, uang tercatat'], ['gagal', 'Jawaban hilang, tidak tercatat'], ['bentrok', 'Tagihan berubah saat dibayar']];
  return html`<section className="card"><header><div><h2>Data demo</h2><p>Semua data rekaan dan hanya tersimpan di browser ini.</p></div></header><div className="isi stack">
    <div className="field"><span className="label">Kumpulan data</span><${Seg} label="Kumpulan data" value=${L.kind} options=${[['normal', '48 rumah'], ['besar', '120 rumah, angka besar'], ['kosong', 'Kosong']]} onPick=${pick}/></div>
    <div className="field"><span className="label">Pembayaran berikutnya</span><${Seg} label="Simulasi gangguan" value=${trouble || ''} options=${faults} onPick=${(v) => { trouble = v || null; redraw((n) => n + 1); }}/><p className="hint">Untuk mencoba cara aplikasi menangani gangguan. Berlaku sekali.</p></div>
    <div><${Btn} kind="danger" onClick=${resetDemo}>Kembalikan data awal<//></div></div></section>`;
}
function Pengaturan({ arg }) {
  const [dlg, setDlg] = useState(null), tab = arg || 'iuran';
  return html`<div className="kepala"><div><h1 id="judul" tabIndex="-1">Pengaturan</h1><p>Iuran, profil RT, dan data demo</p></div></div>
    <div><${Seg} label="Bagian pengaturan" value=${tab} options=${[['iuran', 'Iuran & tarif'], ['profil', 'Profil RT'], ['demo', 'Data demo']]} onPick=${(k) => go(`#/pengaturan/${k}`)}/></div>
    ${tab === 'profil' ? html`<${Profile}/>` : tab === 'demo' ? html`<${Demo}/>` : html`<section className="card"><header><div><h2>Iuran & tarif</h2><p>Iuran nonaktif tidak ikut di tagihan bulan baru.</p></div><${Btn} icon="plus" size="sm" onClick=${() => setDlg({})}>Tambah iuran<//></header>
      ${L.dues.length ? html`<ul className="list">${L.dues.map((d) => html`<li className="baris-link" key=${d.id}><span className="t"><span>${d.name}</span><small>${d.unit ? `Dari meter, per ${d.unit}` : 'Tetap tiap bulan'}</small></span><b>${rp(d.rate)}</b><${Pill} kind=${d.active ? 'paid' : 'none'}>${d.active ? 'Aktif' : 'Nonaktif'}<//><${Btn} size="sm" label=${`Ubah ${d.name}`} onClick=${() => setDlg({ d })}>Ubah<//></li>`)}</ul>` : html`<${Empty} icon="wallet" title="Belum ada iuran">Tambahkan iuran sebelum membuat tagihan.<//>`}</section>`}
    ${dlg && html`<${DueDialog} d=${dlg.d} onClose=${() => setDlg(null)}/>`}`;
}


export function PreviewDashboard() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    L = initializePreviewLedger(params.get('data') || 'normal');
    root = () => redraw((value) => value + 1);
    load();
    redraw((value) => value + 1);
    return () => { root = () => {}; };
  }, []);
  return html`<div className="rt-preview"><${App}/></div>`;
}

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true' ? '/dashboard/' : '/login/';
const rumahNo = (no) => L.houses.find((h) => h.no === no);

function Coba() {
  const h = rumahNo('33'), pay = payOf(h), [step, setStep] = useState('isi'), box = useRef(), lastStep = useRef(step);
  useEffect(() => { if (lastStep.current === step) return; lastStep.current = step; box.current.focus({ preventScroll: true }); box.current.scrollIntoView({ block: 'nearest' }); }, [step]);
  return html`<div className="d-head" key="head" ref=${box} tabIndex="-1" style=${{ outline: "none" }}><${Plate} no=${h.no} lg/><div className="grow"><h2>${h.name}</h2><p>${step === 'isi' ? 'Terima pembayaran' : 'Pratinjau kuitansi'}</p></div></div>
    ${step === 'isi' ? html`<${Entry} key="entry" h=${h} pay=${pay} autoFocus=${false} onNext=${() => setStep('periksa')}/>`
    : html`<div key="draft" className="d-body langkah"><div className="sunk"><${Paper} draft r=${pay.draft()}/></div></div><div key="actions" className="d-foot"><p className="hint">Di halaman ini tidak ada yang dicatat.</p><div className="acts"><${Btn} size="lg" onClick=${() => setStep('isi')}>Ubah<//><${Btn} kind="primary" size="lg" href=${`${DEMO}#/tagihan/${h.id}`}>Buka rumah 33 di demo<//></div></div>`}`;
}
function Kertas() {
  const batal = L.receipts.find((r) => r.void), dua = L.receipts.find((r) => new Set(r.items.map((x) => x.p)).size > 1);
  return html`<${Paper} r=${dua}/><${Paper} r=${batal}/>`;
}
function ContohMeter() {
  const [last, setLast] = useState(null), l = L.unread().slice(0, 2), b = last && L.bills.find((x) => x.id === last);
  const lanjut = (id) => { setLast(id); setTimeout(() => document.querySelector('#meter [data-meter]')?.focus({ preventScroll: true }), 30); };
  return html`<div className="card">${l.map((x) => html`<${MeterRow} key=${x.id} b=${x} onSaved=${lanjut}/>`)}
    <p className="foot" role="status">${b ? html`Rumah ${L.house(b.h).no}: ${num(b.close - b.open)} ${b.unit}, ditagih <b className="num">${rp(b.amount)}</b>.` : `${L.unread().length} meter belum diisi. Coba angka akhir ${num(l[0].open + 14)} untuk rumah ${L.house(l[0].h).no}.`}${!l.length && html` <a className="link" href=${`${DEMO}#/meter`}>Buka di demo</a>`}</p></div>`;
}
function ContohLaporan() {
  const data = L.periods.map((m) => ({ k: m, t: MONTHS[+m.slice(5) - 1].slice(0, 3), full: periodName(m), v: L.cash(m).total })), c = L.closes.at(-1);
  return html`<div className="card"><header><div><h2>Uang masuk per bulan</h2><p>Juli sampai Desember 2026</p></div></header><div className="isi"><${BarChart} data=${data} height=${190} label="Uang masuk per bulan, Juli sampai Desember 2026"/></div>
    <p className="foot">${periodName(c.p)} ditutup ${dateText(c.at)}: <b className="num">${rp(c.total)}</b>, ${c.n} kuitansi.</p></div>`;
}



export function PreviewLanding() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    L = initializePreviewLedger(params.get('data') || 'normal');
    root = () => redraw((value) => value + 1);
    load();
    const sample = rumahNo('33');
    if (sample) { payOf(sample).allocate(100000); mem.draft[sample.id].cash = '100.000'; }
    redraw((value) => value + 1);

    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const syncMotion = () => document.querySelector('.rt-preview')?.classList.toggle('gerak', motion.matches);
    motion.addEventListener('change', syncMotion);
    syncMotion();
    const bilah = document.querySelector('.rt-preview .bilah');
    const onScroll = () => bilah?.toggleAttribute('data-gulir', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const reveal = new IntersectionObserver((entries) => entries.filter((entry) => entry.isIntersecting).forEach((entry, index) => {
      entry.target.style.setProperty('--jeda', `${Math.min(index, 3) * .08}s`);
      entry.target.dataset.tampak = '';
      reveal.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.rt-preview [data-masuk]').forEach((element) => reveal.observe(element));
    const links = [...document.querySelectorAll('.rt-preview .bilah .tautan a')];
    const sections = new IntersectionObserver((entries) => entries.forEach((entry) => {
      const link = links.find((item) => item.hash === `#${entry.target.id}`);
      if (!link) return;
      if (entry.isIntersecting) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
    }), { rootMargin: '-45% 0px -54% 0px' });
    links.forEach((link) => { const section = document.querySelector(link.hash); if (section) sections.observe(section); });
    const menu = document.querySelector('.rt-preview #menu-depan');
    const closeMenu = (event) => { if (event.target.closest('a')) menu?.hidePopover(); };
    menu?.addEventListener('click', closeMenu);
    const onHash = () => {
      if (window.location.hash.startsWith('#/')) {
        const hash = window.location.hash;
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        window.location.assign(`${DEMO}${hash}`);
      }
    };
    window.addEventListener('hashchange', onHash);
    const eligible = window.matchMedia('(min-width: 64em) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let lenis = null;
    const updateLenis = () => {
      if (eligible.matches && !lenis) lenis = new Lenis({ autoRaf: true, lerp: .14, anchors: { offset: 0 } });
      else if (!eligible.matches && lenis) { lenis.destroy(); lenis = null; }
    };
    eligible.addEventListener('change', updateLenis);
    updateLenis();
    return () => {
      root = () => {};
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('hashchange', onHash);
      motion.removeEventListener('change', syncMotion);
      menu?.removeEventListener('click', closeMenu);
      eligible.removeEventListener('change', updateLenis);
      reveal.disconnect();
      sections.disconnect();
      lenis?.destroy();
    };
  }, []);
  const gerak = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  return html`<div className=${cx('rt-preview', gerak && 'gerak')}><div className="depan">
<a className="lompat" href="#isi">Lompat ke isi</a>

<header className="bilah" id="atas">
  <div className="lebar">
    <a className="merek" href="#atas" aria-label="RT Billing, ke bagian atas"><span className="logo" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path d="M2 10.6 10 3l8 7.6v6.2a1 1 0 0 1-1 1h-5v-5H8v5H3a1 1 0 0 1-1-1z"/><path d="M1 10.7 10 2l9 8.7" fill="none" stroke="currentColor" strokeWidth="1.2"/></svg></span>RT Billing</a>
    <nav className="tautan" aria-label="Utama"><a href="#manfaat">Dashboard</a><a href="#fitur">Fitur</a><a href="#cara">Cara kerja</a><a href="#tanya">Tanya jawab</a></nav>
    <a className="btn primary nav-cta" href=${DEMO}>Coba demo</a>
    <button type="button" className="btn ghost icon buka-menu" popovertarget="menu-depan" aria-label="Buka navigasi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg></button>
    <nav className="menu-depan" id="menu-depan" popover="auto" aria-label="Menu"><a href="#manfaat">Dashboard</a><a href="#fitur">Fitur</a><a href="#cara">Cara kerja</a><a href="#tanya">Tanya jawab</a></nav>
  </div>
</header>

<main id="isi" tabIndex="-1">
  <section className="hero-depan" aria-labelledby="h-utama">
    <div className="hero-inner lebar">
      <div className="hero-copy">
        <p className="hero-kicker"><span className="hero-kicker-mark">RT / 05</span><span>Catatan kas warga</span><span className="hero-kicker-rule" aria-hidden="true"></span><span>Demo interaktif</span></p>
        <h1 id="h-utama">Satu petak,<br/><em>satu rumah.</em></h1>
        <p className="hero-lede">Jelajahi cara tagihan, pembayaran, meter air, dan kuitansi dicatat dalam satu alur RT.</p>
        <div className="hero-actions"><a className="btn primary lg" href=${DEMO}>Coba demo <svg className="panah" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a><a className="btn hero-secondary lg" href="#manfaat">Lihat dashboard</a></div>
        <p className="hero-note"><span className="hero-note-dot" aria-hidden="true"></span>Tanpa daftar. Semua data di demo adalah rekaan.</p>
      </div>
      <figure className="hero-scene">
        <img src="/preview/lingkungan-rt.webp" width="1440" height="960" alt="Ilustrasi editorial gang perumahan Indonesia, dengan satu rumah pada tiap petak dan jalan bersama di tengah." fetchPriority="high" />
        <figcaption><span>LINGKUNGAN / RT 05 RW 02</span><span>01 / satu rumah per petak</span></figcaption>
        <span className="hero-scene-index" aria-hidden="true">01</span>
      </figure>
    </div>
    <div className="hero-colophon lebar"><span>RT BILLING / BUKU IURAN DIGITAL</span><span className="hero-colophon-line" aria-hidden="true"></span><a href="#manfaat">Lihat cara catatan bertemu dashboard <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a></div>
  </section>

  <section className="product-showcase" id="manfaat" aria-labelledby="h-manfaat">
    <div className="lebar">
      <div className="product-heading">
        <p className="section-label"><span>01</span> / RINGKASAN RT</p>
        <div><h2 id="h-manfaat">Kas RT, dari ringkasan sampai ke satu rumah.</h2><p>Dashboard demo menampilkan tagihan, status pembayaran, meter, dan hal yang perlu ditindaklanjuti dalam satu konteks.</p></div>
      </div>
      <div className="product-assembly" data-masuk>
        <figure className="product-screen">
          <div className="product-screenbar"><span className="product-window-name"><i aria-hidden="true"></i> RT Billing <b>/ Ringkasan</b></span><span className="product-window-period">DEMO · DES 2026</span></div>
          <a className="product-image" href=${DEMO} aria-label="Buka dashboard RT Billing demo">
            <picture><source media="(max-width: 47.99em)" srcSet="/preview/dashboard-mobile.webp" width="780" height="1240" /><img src="/preview/dashboard-desktop.webp" width="2560" height="1520" alt="Tampilan dashboard demo RT Billing dengan ringkasan tagihan, denah rumah, dan pembayaran terakhir. Angka dan nama di dalamnya merupakan data rekaan." /></picture>
          </a>
        </figure>
        <aside className="product-note"><p className="product-note-label">YANG TERLIHAT</p><h3>Tagihan.<br/>Pembayaran.<br/>Tindak lanjut.</h3><p>Masuk ke demo untuk membuka denah atau menelusuri satu tagihan.</p><a className="product-note-link" href=${DEMO}>Jelajahi dashboard <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></aside>
      </div>
      <p className="product-caption"><span>ANTARMUKA DASHBOARD</span><span>Tangkapan dari demo · data sintetis</span></p>
    </div>
  </section>

  <section className="signature" aria-labelledby="h-denah-story">
    <div className="lebar signature-grid">
      <div className="signature-copy">
        <p className="section-label"><span>02</span> / SATU PETAK, SATU RUMAH</p>
        <h2 id="h-denah-story">Lihat satu RT sebagai kumpulan rumah.</h2>
        <p>Setiap petak mewakili satu rumah. Sorot status atau pilih petaknya untuk membuka tagihan di demo.</p>
        <a className="signature-link" href=${`${DEMO}#/warga`}>Lihat daftar warga <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <p className="signature-foot">Peta ini memakai data rekaan dan hanya dapat diubah di demo.</p>
      </div>
      <div id="denah" className="denah-showcase" data-masuk><${Denah}/></div>
    </div>
  </section>

  <section className="masalah" aria-labelledby="h-masalah">
    <div className="lebar">
      <div className="problem-heading"><p className="section-label"><span>03</span> / CATATAN HARIAN</p><h2 id="h-masalah">Buku tulis cukup, sampai ada yang bertanya.</h2><p>Contoh pertanyaan yang perlu dijawab dari catatan iuran dan pembayaran.</p></div>
      <dl className="problem-list">
        <div data-masuk><dt>“Bulan lalu saya sudah bayar, kan?”</dt><dd>Jawabannya ada di halaman lama, atau hanya di ingatan bendahara.</dd></div>
        <div data-masuk><dt>“Titip seratus ribu dulu, ya.”</dt><dd>Cicilan ditulis di pinggir halaman. Bulan mana yang sudah lunas jadi kabur.</dd></div>
        <div data-masuk><dt>“Kok tagihan air saya naik?”</dt><dd>Angka meter, tarif, dan hitungannya tersebar di catatan berbeda.</dd></div>
        <div data-masuk><dt>“Uangnya cocok dengan buku?”</dt><dd>Pengurus berganti, tetapi jumlah tiap bulan tidak pernah benar-benar dikunci.</dd></div>
      </dl>
    </div>
  </section>

  <section className="fitur" id="fitur" aria-labelledby="h-fitur">
    <div className="lebar">
      <div className="feature-heading"><p className="section-label"><span>04</span> / ALUR DI DALAM DEMO</p><h2 id="h-fitur">Dari uang diterima sampai buku ditutup.</h2><p>Coba contoh pembayaran dan dokumen langsung di halaman ini. Perubahan hanya berlaku di browser Anda.</p></div>

      <article className="belah feature-row" aria-labelledby="h-bayar">
        <div className="kata"><p className="feature-index">01 / PEMBAYARAN</p><h3 id="h-bayar">Masukkan jumlahnya. Periksa pembagiannya.</h3><p>Di demo, pembayaran dapat dicatat penuh atau bertahap. Tinjau draf kuitansi sebelum menyimpan.</p><p className="coba-kata">Rumah 33 menitip Rp100.000 untuk dua tagihan. Ubah jumlahnya untuk melihat draf lain.</p></div>
        <div id="coba" className="hidup coba" data-masuk><${Coba}/></div>
      </article>

      <article className="belah balik feature-row" aria-labelledby="h-kuitansi">
        <div className="kata"><p className="feature-index">02 / KUITANSI</p><h3 id="h-kuitansi">Setiap pembayaran punya bukti.</h3><p>Di demo, nomor kuitansi berlanjut. Pembatalan tetap tersimpan dengan alasan, tanggal, dan nama petugas.</p><p>Unduh PDF, cetak, atau salin teks kuitansi untuk dibagikan.</p><a className="lanjut" href=${`${DEMO}#/kuitansi`}>Buka daftar kuitansi <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
        <div id="kertas" className="hidup kertas" data-masuk><${Kertas}/></div>
      </article>

      <div className="dua-fitur">
        <article className="detail-feature" aria-labelledby="h-meter"><div className="detail-copy"><p className="feature-index">03 / METER AIR</p><h3 id="h-meter">Isi meter, baris demi baris.</h3><p>Masukkan angka akhir, lanjut ke rumah berikutnya, dan periksa ketika pemakaian melonjak.</p></div><div id="meter" className="hidup" data-masuk><${ContohMeter}/></div></article>
        <article className="detail-feature" aria-labelledby="h-laporan"><div className="detail-copy"><p className="feature-index">04 / LAPORAN</p><h3 id="h-laporan">Cocokkan uang dengan catatan.</h3><p>Di demo, penerimaan ditampilkan per bulan. Buku dapat ditutup setelah diperiksa.</p></div><div id="laporan" className="hidup" data-masuk><${ContohLaporan}/></div></article>
      </div>
    </div>
  </section>

  <section className="cara" id="cara" aria-labelledby="h-cara">
    <div className="lebar">
      <div className="section-heading"><p className="section-label"><span>05</span> / RITME BULANAN</p><h2 id="h-cara">Satu alur, dari awal bulan sampai tutup buku.</h2></div>
      <ol>
        <li data-masuk><span className="step-index">01</span><h3>Daftarkan rumah dan iuran</h3><p>Tentukan iuran tetap dan yang dihitung dari meter.</p><a className="lanjut" href=${`${DEMO}#/warga`}>Buka Warga</a></li>
        <li data-masuk><span className="step-index">02</span><h3>Buat tagihan bulan ini</h3><p>Tinjau tagihan rumah aktif dengan tarif yang berlaku.</p><a className="lanjut" href=${`${DEMO}#/tagihan`}>Buka Tagihan</a></li>
        <li data-masuk><span className="step-index">03</span><h3>Isi meter dan terima pembayaran</h3><p>Catat angka meter atau uang yang diterima.</p><a className="lanjut" href=${`${DEMO}#/meter`}>Buka Meter air</a></li>
        <li data-masuk><span className="step-index">04</span><h3>Cocokkan, lalu tutup buku</h3><p>Periksa laporan sebelum menutup bulan.</p><a className="lanjut" href=${`${DEMO}#/laporan`}>Buka Laporan</a></li>
      </ol>
    </div>
  </section>

  <section className="tanya lebar" id="tanya" aria-labelledby="h-tanya">
    <div className="faq-heading"><p className="section-label"><span>06</span> / SEBELUM MENCOBA</p><h2 id="h-tanya">Yang perlu diketahui.</h2><p>Jawaban singkat tentang demo RT Billing.</p></div>
    <div className="faq-list">
      <details name="tanya" open><summary>Apakah sudah bisa dipakai untuk RT saya?</summary><p>Belum. Yang tersedia sekarang adalah demo dengan data rekaan. Pendaftaran untuk RT sungguhan belum dibuka.</p></details>
      <details name="tanya"><summary>Apakah yang saya isi di demo tersimpan?</summary><p>Hanya di browser Anda, dan bisa dikembalikan ke awal lewat Pengaturan. Jangan masukkan data warga sungguhan.</p></details>
      <details name="tanya"><summary>Apakah warga perlu memasang aplikasi?</summary><p>Tidak. RT Billing dipakai oleh pengurus. Warga cukup menerima kuitansinya.</p></details>
      <details name="tanya"><summary>Apakah uang warga lewat RT Billing?</summary><p>Tidak. Uang tetap diterima langsung oleh pengurus. RT Billing hanya mencatatnya.</p></details>
      <details name="tanya"><summary>Bagaimana bila tarif iuran berubah?</summary><p>Tarif baru berlaku untuk tagihan yang dibuat sesudahnya. Tagihan yang sudah ada tidak ikut berubah.</p></details>
      <details name="tanya"><summary>Bagaimana bila uang telanjur dicatat ke rumah yang salah?</summary><p>Batalkan kuitansinya dan tulis alasannya. Tagihan rumah itu terbuka lagi, lalu catat uangnya di rumah yang benar.</p></details>
    </div>
  </section>
</main>

<div className="penutup">
  <section className="lebar akhir" aria-labelledby="h-akhir">
    <div className="final-copy"><p className="section-label"><span>07</span> / COBA SENDIRI</p><h2 id="h-akhir">Mulai dari satu pembayaran.</h2><p>Buka tagihan rumah 5, masukkan uang yang diterima, lalu periksa draf kuitansinya.</p><a className="btn lg terang" href=${`${DEMO}#/tagihan/h5`}>Buka rumah 5 di demo <svg className="panah" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
    <div className="final-signature" aria-hidden="true"><span>SATU</span><b>PETAK</b><span>SATU</span><b>RUMAH</b></div>
  </section>
  <footer className="lebar">
    <a className="merek" href="#atas"><span className="logo" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor"><path d="M2 10.6 10 3l8 7.6v6.2a1 1 0 0 1-1 1h-5v-5H8v5H3a1 1 0 0 1-1-1z"/><path d="M1 10.7 10 2l9 8.7" fill="none" stroke="currentColor" strokeWidth="1.2"/></svg></span>RT Billing</a>
    <nav aria-label="Halaman"><a href="#manfaat">Dashboard</a><a href="#fitur">Fitur demo</a><a href="#cara">Cara kerja</a><a href="#tanya">Tanya jawab</a></nav>
    <nav aria-label="Demo"><a href=${DEMO}>Buka dashboard</a><a href=${`${DEMO}#/tagihan`}>Tagihan</a><a href=${`${DEMO}#/kuitansi`}>Kuitansi</a><a href=${`${DEMO}#/laporan`}>Laporan</a></nav>
    <p className="kecil-depan">Versi demo. Semua nama, rumah, dan angka di halaman ini rekaan.</p>
  </footer>
</div>
</div></div>`;
}
