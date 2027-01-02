'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent, ReactNode } from 'react';
import { Hero, ReceiptFlow } from '@/components/preview/Hero';
import Lenis from 'lenis';
import {
  Ledger, dateShort, dateText, getPreviewLedger, initializePreviewLedger, monthOf, MONTHS, nextPeriod, noText, num, parseMeter, parseRupiah, periodName, periodShort, resetPreviewLedger, rp, sameKey, savePreviewLedger, TODAY, terbilang,
  type Bill, type CashDay, type Due, type DueFormValues, type House, type HouseFormValues, type HouseState, type PayItem, type Receipt, type RtProfile, type TotalsDue,
} from './ledger';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Perilaku bersama semua tampilan: status, pencarian, antrean, dan mesin pembayaran.
// Tampilan hanya menggambar. Tidak ada tampilan yang boleh menyimpulkan status sendiri.
// ?data=normal|besar|kosong memilih data. ?uji=putus|gagal|bentrok menyimulasikan satu gangguan pada pembayaran pertama.
// putus: tercatat tetapi jawabannya hilang. gagal: jawabannya hilang dan memang tidak tercatat.
const params = new URLSearchParams(typeof window === 'undefined' ? '' : ((window as Window & { __uji?: string }).__uji ?? window.location.search));
let L: Ledger = getPreviewLedger();
let trouble: string | null = params.get('uji');
let root: () => void = () => {};
const bump = () => root();
const go = (h: string) => { location.hash = h; };

interface Draft {
  pick: Record<string, boolean>;
  amt: Record<string, string>;
  on: string;
  late: string;
  key: string;
  cash?: string;
  manual?: boolean;
}

interface MeterDraft {
  open?: string;
  close?: string;
}

interface Mem {
  form: Record<string, unknown>;
  draft: Record<string, Draft>;
  drafts: Record<string, MeterDraft>;
  q: string;
  f: string;
  sort: string;
  rq: string;
  rf: string;
  wq: string;
  wf: string;
  p: string | null;
  mode: string;
  lm?: string | null;
  sending?: string | null;
  done?: number | null;
  fresh?: number | null;
  note?: { h: string; text: string } | null;
  was?: Record<string, number> | null;
}

const mem: Mem = { form: {}, draft: {}, drafts: {}, q: '', f: 'todo', sort: 'no', rq: '', rf: 'all', wq: '', wf: 'all', p: null, mode: 'bill' };
const plural = (n: number, w: string) => `${num(n)} ${w}`;

// Ketukan kedua dari ketuk ganda tidak boleh mengenai layar di balik dialog yang baru tertutup.
let shut = 0;
if (typeof window !== 'undefined') window.addEventListener('click', (e) => { if (e.detail > 0 && Date.now() - shut < 350) { e.preventDefault(); e.stopPropagation(); } }, true);

/* Status: satu kata untuk satu keadaan, di semua layar */
const BILL_TEXT: Record<string, string> = { meter: 'Menunggu meter', zero: 'Tidak ada tagihan', paid: 'Lunas', part: 'Dibayar sebagian', open: 'Belum dibayar' };
const lateMonths = (s: HouseState) => [...new Set(s.late.map((b) => periodShort(b.p).slice(0, 3)))].join(', ');
interface HouseStatus {
  kind: string;
  text: string;
  share?: number;
}
function houseStatus(h: House, s: HouseState = L.state(h)): HouseStatus {
  if (s.kind === 'unsure') return { kind: 'unsure', text: 'Belum pasti tercatat' };
  if (mem.sending === h.id) return { kind: 'sending', text: 'Sedang dicatat' };
  if (s.kind === 'none' || s.kind === 'zero') return { kind: s.kind, text: s.kind === 'zero' ? 'Tidak ada tagihan' : 'Belum dibuatkan tagihan' };
  if (s.late.length) return { kind: 'late', text: `Tunggakan ${lateMonths(s)}` };
  if (s.kind === 'part') return { kind: 'part', text: `Dibayar ${rp(s.paid)}`, share: s.paid / (s.billed || 1) };
  return { kind: s.kind, text: BILL_TEXT[s.kind] };
}

/* Pencarian dan antrean */
// Semua kata harus cocok, urutan bebas. Huruf ganda disamakan (goreti = Goretti) dan telepon dicari dari angkanya saja.
const plain = (t: string) => t.toLowerCase().replace(/([a-z])\1+/g, '$1');
const match = (words: string, q: string) => { const text = words.toLowerCase(), loose = plain(text); return q.toLowerCase().trim().split(/\s+/).every((w) => text.includes(w) || (plain(w).length > 3 && loose.includes(plain(w)))); };
// Angka pendek pada kuitansi berarti nomor rumah persis; tiga angka atau lebih berarti nomor kuitansi.
const hitSlip = (r: Receipt, q: string) => { const t = q.trim(); return /^\d{1,2}$/.test(t) ? r.houseNo === t : /^\d{3,}$/.test(t) ? noText(r.no).includes(t) : match(`${noText(r.no)} rumah ${r.houseNo} ${r.name}`, q); };
const hit = (h: House, q: string) => { const digits = q.replace(/[\s-]/g, ''); return match(`rumah ${h.no} ${h.name}`, q) || (/^\d{4,}$/.test(digits) && h.phone.replace(/\D/g, '').includes(digits)); };
const FILTERS: [string, string, (s: HouseState) => boolean][] = [['todo', 'Perlu ditagih', (s) => s.can.length > 0], ['late', 'Tunggakan', (s) => s.late.length > 0], ['meter', 'Meter kosong', (s) => s.meter > 0], ['paid', 'Lunas', (s) => s.kind === 'paid'], ['all', 'Semua', () => true]];
const exact = (h: House) => sameKey(h.no) === sameKey(mem.q.replace(/^\s*rumah\s+/i, ''));
function queue() { const f = FILTERS.find((x) => x[0] === mem.f)![2], r = L.houses.map((h) => ({ h, s: L.state(h) })).filter((x) => (mem.q.trim() ? hit(x.h, mem.q) : f(x.s))); if (mem.q.trim()) return r.sort((a, b) => Number(exact(b.h)) - Number(exact(a.h))); return mem.sort === 'due' ? r.sort((a, b) => b.s.due - a.s.due) : r; }
function nextHouse(id: string) { const l = L.houses.filter((h) => h.id === id || (L.state(h).can.length && L.state(h).kind !== 'unsure')), i = l.findIndex((h) => h.id === id); return [...l.slice(i + 1), ...l.slice(0, i)][0]; }
const COUNT: Record<string, (l: { h: House; s: HouseState }[]) => string> = { todo: (l) => `${plural(l.length, 'rumah')} bisa ditagih, semua bulan ${rp(l.reduce((s, x) => s + x.s.due, 0))}`, late: (l) => `${plural(l.length, 'rumah')}, tunggakan ${rp(l.reduce((s, x) => s + x.s.lateDue, 0))}`, meter: (l) => `${plural(l.length, 'rumah')}, ${l.reduce((s, x) => s + x.s.meter, 0)} meter belum diisi`, paid: (l) => `${plural(l.length, 'rumah')} lunas untuk semua bulan`, all: (l) => plural(l.length, 'rumah') };

/* Tanggal Indonesia. Tiga pilihan, tanpa input type=date yang formatnya mengikuti bahasa browser. */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const tanggalPanjang = (d: string) => `${HARI[new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${+d.slice(8)} ${periodName(d.slice(0, 7))}`;
const awalBuku = () => `${L.periods[0] || monthOf(TODAY)}-01`;
// Hanya menawarkan tanggal yang boleh: dari awal buku sampai hari ini. Tanggal 31 menyesuaikan saat bulannya lebih pendek.
function PilihTanggal({ on, awal = awalBuku(), akhir = TODAY, kunci, onUbah, cls, id = 'tgl' }: { on: string; awal?: string; akhir?: string; kunci?: boolean; onUbah: (v: string) => void; cls?: string; id?: string }) {
  const [y, m, d] = on.split('-').map(Number), [ay, am] = awal.split('-').map(Number), [zy, zm, zd] = akhir.split('-').map(Number), pad = (n: number) => String(n).padStart(2, '0'), urut = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const mau = useRef(d); // tanggal yang dipilih orangnya, supaya 31 tidak hilang setelah lewat bulan pendek
  const bulan = (yy: number): [number, number] => [yy === ay ? am : 1, yy === zy ? zm : 12], hari = (yy: number, mm: number) => (yy === zy && mm === zm ? zd : new Date(Date.UTC(yy, mm, 0)).getUTCDate());
  const set = (yy: number, mm: number, dd: number) => { const [lo, hi] = bulan(yy), x = Math.min(hi, Math.max(lo, mm)); onUbah(`${yy}-${pad(x)}-${pad(Math.min(dd, hari(yy, x)))}`); };
  const pilih = (k: string, nama: string, now: number, l: number[], f: (v: number) => void) => <label><span className="sr">{nama}</span><select className={cls} id={`${id}-${k}`} disabled={kunci} value={now} onChange={(e) => f(+e.currentTarget.value)}>{l.map((v) => <option key={v} value={v}>{k === 'bulan' ? MONTHS[v - 1] : v}</option>)}</select></label>;
  return <fieldset className="pilih-tanggal"><legend className="sr">Tanggal uang diterima</legend>{pilih('hari', 'Tanggal', d, urut(1, hari(y, m)), (v) => { mau.current = v; set(y, m, v); })}{pilih('bulan', 'Bulan', m, urut(...bulan(y)), (v) => set(y, v, mau.current))}{pilih('tahun', 'Tahun', y, urut(ay, zy), (v) => set(v, m, mau.current))}</fieldset>;
}

/* Pembayaran */
// Tombol uang baru aktif setelah layar periksa sempat dibaca, dan hanya berjalan sekali.
function useArmed(ms = 600) { const [on, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), ms); return () => clearTimeout(t); }, [ms]); return on; }
const billNote = (b: Bill) => (b.unit ? `${num(b.open ?? 0)} → ${num(b.close ?? 0)}, ${num((b.close ?? 0) - (b.open ?? 0))} ${b.unit} × ${rp(b.rate)}` : '');
// Keadaan pengisian satu rumah. Tersimpan di luar komponen, jadi tidak hilang saat berpindah layar.
interface DraftItem { bill: string; due: string; p: string; amount: number; of: number | null; left: number; note: string; }
interface DraftData { name: string; houseNo: string; on: string; total: number; items: DraftItem[]; }
interface Pay {
  h: House; s: HouseState; d: Draft;
  able: Bill[]; picked: (b: Bill) => boolean; split: (b: Bill) => boolean; value: (b: Bill) => number; problem: (b: Bill) => string;
  chosen: Bill[]; total: number; dateBad: string; shut: boolean; rest: { b: Bill; left: number | null }[]; periods: string[]; ready: boolean;
  was: (b: Bill) => number | null;
  toggle: (b: Bill) => void; pickOnly: (f: (b: Bill) => boolean) => void; openSplit: (b: Bill) => void; closeSplit: (b: Bill) => void;
  write: (b: Bill, t: string) => void; setOn: (on: string) => void; setLate: (t: string) => void;
  allocate: (cash: number) => number;
  items: () => PayItem[];
  draft: () => DraftData;
  warn: string[];
}
function payOf(h: House): Pay {
  const s = L.state(h), d = mem.draft[h.id] ??= { pick: {}, amt: {}, on: TODAY, late: '', key: `${h.id}-${Date.now()}-${Math.random()}` };
  const able = [...s.can, ...s.ahead.filter((b) => b.amount)], picked = (b: Bill) => d.pick[b.id] ?? !L.isAhead(b), split = (b: Bill) => d.amt[b.id] !== undefined;
  const value = (b: Bill) => (split(b) ? parseRupiah(d.amt[b.id]) : L.left(b)), problem = (b: Bill) => (!picked(b) || !split(b) ? '' : !value(b) ? 'Tulis jumlah seperti 30.000.' : value(b) > L.left(b) ? `Paling banyak ${rp(L.left(b))}.` : '');
  const chosen = able.filter(picked), good = chosen.filter((b) => !problem(b)), total = good.reduce((a, b) => a + value(b), 0), month = monthOf(d.on), dateBad = L.dateError(d.on), shut = !dateBad && L.isClosed(month);
  const rest = [...s.open, ...s.ahead.filter((b) => picked(b))].map((b) => ({ b, left: b.amount === null ? null : L.left(b) - (chosen.includes(b) && !problem(b) ? value(b) : 0) })).filter((x) => x.left !== 0);
  const set = (f: (draft: Draft) => void) => { f(d); bump(); };
  return { h, s, d, able, picked, split, value, problem, chosen, total, dateBad, shut, rest, periods: [...new Set([...s.open, ...able].map((b) => b.p))].sort(),
    ready: chosen.length > 0 && good.length === chosen.length && L.wait?.h !== h.id, was: (b: Bill) => (mem.was?.[b.id] !== undefined && mem.was[b.id] !== L.left(b) ? mem.was[b.id] : null),
    toggle: (b: Bill) => set(() => { d.pick[b.id] = !picked(b); if (!d.pick[b.id]) delete d.amt[b.id]; }), pickOnly: (f: (b: Bill) => boolean) => set(() => able.forEach((b) => { d.pick[b.id] = f(b); if (!f(b)) delete d.amt[b.id]; })),
    openSplit: (b: Bill) => set(() => { d.pick[b.id] = true; d.amt[b.id] = ''; }), closeSplit: (b: Bill) => set(() => { delete d.amt[b.id]; }), write: (b: Bill, t: string) => set(() => { d.amt[b.id] = t; }), setOn: (on: string) => set(() => { d.on = on; }), setLate: (t: string) => set(() => { d.late = t; }),
    // Membagi uang ke tagihan tertua dahulu. Mengembalikan kelebihannya.
    allocate: (cash: number) => { let n = cash; set(() => able.filter((b) => !L.isAhead(b)).sort((x, y) => x.p.localeCompare(y.p)).forEach((b) => { const x = Math.min(n, L.left(b)); n -= x; d.pick[b.id] = x > 0; if (x > 0 && x < L.left(b)) d.amt[b.id] = num(x); else delete d.amt[b.id]; })); return n; },
    items: () => good.map((b) => ({ id: b.id, amount: value(b), left: L.left(b) })),
    draft: () => ({ name: h.name, houseNo: h.no, on: d.on, total, items: good.map((b) => ({ bill: b.id, due: b.due, p: b.p, amount: value(b), of: b.amount, left: L.left(b) - value(b), note: billNote(b) })) }),
    warn: chosen.filter((b) => b.unit && !b.paid).flatMap((b) => L.meterNotes(b, b.open ?? 0, b.close ?? 0)) };
}
const restText = (rest: { b: Bill; left: number | null }[]) => rest.map(({ b, left }) => `${b.due} ${periodShort(b.p)} ${left === null ? '(menunggu meter)' : rp(left)}`);
// Yang masih terutang saat ini, langsung dari buku. Tidak terpengaruh pilihan yang sedang diisi.
const owed = (h: House) => restText(L.state(h).open.map((b) => ({ b, left: L.left(b) })));
const brief = (l: string[], n = 4) => (l.length > n ? `${l.slice(0, n).join(', ')}, dan ${l.length - n} lagi` : l.join(', '));
// Satu pengiriman. phase: ready, sending, unsure, refused. onDone hanya dipanggil bila layarnya masih terbuka.
function useSend(pay: Pay, onDone: (r: Receipt) => void) {
  const { h, d } = pay, armed = useArmed(), alive = useRef(true), [phase, setPhase] = useState('ready'), [err, setErr] = useState('');
  const [snap] = useState(() => ({ items: pay.items(), draft: pay.draft() }));
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function send() {
    if (!armed || mem.sending || phase !== 'ready') return;
    const bad = L.dateError(d.on) || (L.isClosed(monthOf(d.on)) && d.late.trim().length < 5 ? 'Tulis mengapa uang ini terlambat dicatat, minimal 5 huruf.' : ''); if (bad) { setErr(bad); return; }
    mem.sending = h.id; setErr(''); setPhase('sending'); bump(); await new Promise((r) => setTimeout(r, 350)); mem.sending = null;
    const { on, late, key } = d;
    // Perubahan yang masuk akal: meter dibetulkan satu angka, atau tarif naik. Rumus pada tagihan tetap cocok dengan jumlahnya.
    if (trouble === 'bentrok') { trouble = null; const b = L.bills.find((x) => x.id === snap.items.at(-1)!.id)!; if (b.unit) { b.close = (b.close ?? 0) + 1; b.amount = (b.amount ?? 0) + b.rate; } else { b.rate += 5000; b.amount = (b.amount ?? 0) + 5000; } }
    try {
      if (trouble === 'putus' || trouble === 'gagal') { const recorded = trouble === 'putus'; trouble = null; L.lose(h.id, snap.items, key, on, late, recorded); setPhase('unsure'); bump(); return; }
      const { receipt } = L.pay(h.id, snap.items, key, on, late); delete mem.draft[h.id]; mem.was = null;
      if (alive.current) { mem.done = null; mem.fresh = receipt.no; onDone(receipt); } else mem.done = receipt.no;
    } catch (e) {
      // Uang di tangan tidak berubah walau tagihannya berubah. Jumlah yang tadi diserahkan dikunci, tidak ikut naik ke sisa yang baru.
      mem.was = Object.fromEntries(snap.items.map((x) => [x.id, x.left])); d.key += '+'; d.cash = num(snap.draft.total); d.pick = Object.fromEntries(pay.able.map((b) => [b.id, false])); d.amt = {};
      snap.items.forEach((x) => { const b = L.bills.find((y) => y.id === x.id)!, n = Math.min(x.amount, L.left(b) || 0); d.pick[b.id] = n > 0; if (n && n < L.left(b)) d.amt[b.id] = num(n); });
      setErr((e as Error).message); setPhase('refused'); }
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
const slipText = (r: Receipt) => [`KUITANSI No. ${noText(r.no)}`, `${L.rt.name}, diterima ${dateText(r.on)}`, `Terima dari ${r.name}, rumah ${r.houseNo}`, ...r.items.map((x) => `- ${x.due} ${periodShort(x.p)}: ${rp(x.amount)}${x.left ? ` (sisa ${rp(x.left)})` : ''}`), `Jumlah ${rp(r.total)}`, `Diterima oleh ${r.by}`].join('\n');

// Berkas kuitansi: PDF ditulis sendiri dengan huruf bawaan PDF, jadi tidak perlu pustaka atau jaringan.
const winAnsi = (t: string) => t.replace(/−/g, '-').replace(/→/g, 'ke').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/–/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
const bungkus = (t: string, n: number) => winAnsi(t).split(' ').reduce((l: string[], w) => { const last = l[l.length - 1]; if (!last) l.push(w); else if (last.length + w.length < n) l[l.length - 1] = `${last} ${w}`; else l.push(w); return l; }, []).flatMap((s) => s.match(new RegExp(`.{1,${n}}`, 'g')) || ['']);
// Lebar huruf Helvetica untuk karakter yang muncul pada nominal, supaya angka bisa rata kanan.
const lebarAngka = (s: string, size: number) => [...s].reduce((a, c) => a + ({ R: 722, p: 556, '.': 278, '-': 333 } as Record<string, number>)[c] || 556, 0) * size / 1000;
interface PdfLine { s: string; size: number; bold: boolean; gap: number; kanan: string; garis: boolean; }
function barisKuitansi(rt: RtProfile, r: Receipt) {
  const out: PdfLine[] = [], add = (t: string, size = 10, bold = false, gap = 3, kanan = '', garis = false) => bungkus(t, Math.floor((kanan ? 470 : 660) / size)).forEach((s, i) => out.push({ s, size, bold, gap: i ? 2 : gap, kanan: i ? '' : kanan, garis: !i && garis }));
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
function pdfKuitansi(rt: RtProfile, r: Receipt) {
  const esc = (s: string) => s.replace(/[\\()]/g, '\\$&'), kepala = `${r.void ? '0.925 0.392 0.149' : '0.059 0.29 0.22'} rg 36 566 348 6 re f 0 g`, pages: string[][] = [[kepala]]; let y = 560;
  const teks = (l: PdfLine, t: string, x: number) => `BT /F${l.bold ? 2 : 1} ${l.size} Tf ${x.toFixed(1)} ${y} Td (${esc(t)}) Tj ET`;
  barisKuitansi(rt, r).forEach((l) => { y -= l.gap + l.size; if (y < 36) { pages.push([kepala]); y = 552 - l.size; } const page = pages[pages.length - 1]; if (l.garis) page.push(`0.83 G 36 ${y + l.size + 5} m 384 ${y + l.size + 5} l S 0 G`); page.push(teks(l, l.s, 36)); if (l.kanan) page.push(teks(l, winAnsi(l.kanan), 384 - lebarAngka(winAnsi(l.kanan), l.size))); });
  const font = (n: string) => `<</Type/Font/Subtype/Type1/BaseFont/${n}/Encoding/WinAnsiEncoding>>`;
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]/Count ${pages.length}>>`, font('Helvetica'), font('Helvetica-Bold'),
    ...pages.flatMap((c, i) => [`<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 595]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${c.join('\n').length}>>stream\n${c.join('\n')}\nendstream`])];
  let text = '%PDF-1.4\n'; const at = objs.map((o, i) => { const p = text.length; text += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), xref = text.length;
  text += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}
function unduhKuitansi(r: Receipt) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([pdfKuitansi(L.rt, r)], { type: 'application/pdf' }));
  a.download = `kuitansi-${noText(r.no)}-rumah-${r.houseNo.replace(/[^\w-]+/g, '-')}${r.void ? '-batal' : ''}.pdf`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function salinKuitansi(r: Receipt) {
  const text = `${r.void ? 'BATAL\n' : ''}${slipText(r)}`;
  try { if (navigator.share) { await navigator.share({ text }); return ''; } await navigator.clipboard.writeText(text); return 'Teks kuitansi disalin. Tempelkan pada pesan untuk warga.'; }
  catch (e) { return (e as Error).name === 'AbortError' ? '' : 'Teks tidak bisa disalin di peramban ini. Unduh PDF sebagai gantinya.'; }
}

// Komponen dasar. Aturan uang tidak ada di sini: semuanya dari data.js dan logic.js.
const ICON: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5M5 9.5V21h5v-6h4v6h5V9.5', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  bill: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3', drop: 'M12 3s6 6.3 6 11a6 6 0 0 1-12 0c0-4.7 6-11 6-11z', receipt: 'M6 2h9l5 5v15H6zM14 2v6h6M10 13h6M10 17h6',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', gear: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', down: 'M6 9l6 6 6-6', more: 'M5 12h.01M12 12h.01M19 12h.01',
  alert: 'M12 3 2 21h20zM12 10v5M12 18h.01', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', download: 'M12 3v12M7 11l5 5 5-5M4 21h16', print: 'M7 9V3h10v6M7 18H4v-8h16v8h-3M7 14h10v7H7z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', wallet: 'M3 7h16a2 2 0 0 1 2 2v10H3zM3 7V5h13v2M16 14h.01', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
};
const Icon = ({ n, s = 16 }: { n: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={n === 'more' ? 3 : 1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[n]} /></svg>;
const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

interface BtnProps {
  kind?: string;
  size?: string;
  icon?: string;
  label?: string;
  href?: string;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
  onClick?: () => void;
  'aria-busy'?: boolean;
  'aria-disabled'?: boolean;
}
function Btn({ kind, size, icon, label, href, children, className: c, ...p }: BtnProps) {
  const cls = cx('btn', kind, size, !children && 'icon', c), body = <>{icon && <Icon key="btn-icon" n={icon} />}{children}</>;
  const extra = p as Record<string, unknown>;
  return href ? <a className={cls} href={href} aria-label={label} {...extra}>{body}</a> : <button type="button" className={cls} aria-label={label} {...extra}>{body}</button>;
}
const Pill = ({ kind, children }: { kind?: string; children?: ReactNode }) => <span className={cx('pill', kind)}>{children}</span>;
const Plate = ({ no, lg }: { no: string; lg?: boolean }) => <span className={cx('plate', lg && 'lg')} title={no}><span aria-hidden="true">{shortNo(no)}</span><span className="sr">Rumah {no}</span></span>;
const shortNo = (no: string) => (no.length <= 4 ? no : no.replace(/Gg\. Melati Dalam /, 'MD').replace(/Gg\. Melati /, 'M').replace(/Blok /, '').replace(/Ruko /, 'R'));
const Bar = ({ v, of, label }: { v: number; of: number; label?: string }) => <div className="bar" role="img" aria-label={label || `${of ? Math.round((v / of) * 100) : 0}%`}><i style={{ width: `${of ? (v / of) * 100 : 0}%` }}></i></div>;
const Note = ({ kind, children, action }: { kind: string; children?: ReactNode; action?: ReactNode }) => <div className={cx('note', kind)} role={kind === 'bad' ? 'alert' : 'status'}><Icon n={kind === 'ok' ? 'check' : 'alert'} /><div>{children}</div>{action}</div>;
const Empty = ({ icon = 'search', title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) => <div className="empty"><span className="ic"><Icon n={icon} s={18} /></span><h2>{title}</h2><p>{children}</p>{action}</div>;
const Stat = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => <div className="stat"><dt>{label}</dt><dd>{value}{sub && <small>{sub}</small>}</dd></div>;

type SegOption = [string, string] | [string, string, number];
// Segmen: penanda berpindah mengikuti pilihan.
function Seg({ value, options, onPick, label }: { value: string | null; options: SegOption[]; onPick: (k: string) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null), thumb = useRef<HTMLSpanElement>(null);
  useIsoLayoutEffect(() => { const b = box.current!.querySelector<HTMLElement>('[aria-pressed="true"]'), t = thumb.current!; t.style.display = b ? '' : 'none'; if (b) { t.style.width = `${b.offsetWidth}px`; t.style.translate = `${b.offsetLeft}px 0`; } });
  return <div className="seg" ref={box} role="group" aria-label={label}><span className="thumb" ref={thumb} aria-hidden="true"></span>{options.map(([k, t, n]) => <button type="button" key={k} aria-pressed={value === k} onClick={() => onPick(k)}>{t}{n !== undefined && <span className="n">{n}</span>}</button>)}</div>;
}

interface MenuItem { icon?: string; label: string; tail?: string; disabled?: boolean; run: () => void; }
// Menu memakai popover bawaan: tutup lewat Escape atau klik luar. Panah memindahkan fokus.
let menuId = 0;
function Menu({ trigger, items, label, kind, size, end }: { trigger?: ReactNode; items: (MenuItem | null)[]; label: string; kind?: string; size?: string; end?: boolean }) {
  const [id] = useState(() => `menu${++menuId}`), box = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  const place = (e: Event) => {
    if ((e as Event & { newState?: string }).newState !== 'open') return;
    const m = box.current!, r = btn.current!.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, up = r.bottom + h + 8 > innerHeight && r.top > h;
    const left = Math.min(Math.max(8, end ? r.right - w : r.left), innerWidth - w - 8);
    m.style.left = `${left}px`; m.style.top = `${up ? r.top - h - 4 : r.bottom + 4}px`; m.style.setProperty('--origin', `${up ? 'bottom' : 'top'} ${end ? 'right' : 'left'}`);
    m.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  };
  useEffect(() => { const m = box.current!; m.addEventListener('toggle', place); return () => m.removeEventListener('toggle', place); });
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => { if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault(); const l = [...box.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], i = l.indexOf(document.activeElement as HTMLButtonElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); };
  return <><button type="button" ref={btn} className={cx('btn', kind, size, !trigger && 'icon')} {...({ popovertarget: id } as Record<string, unknown>)} aria-haspopup="menu" aria-label={label}>{trigger || <Icon n="more" />}</button>
    <div className="menu" id={id} ref={box} {...({ popover: 'auto' } as Record<string, unknown>)} role="menu" onKeyDown={arrows}>{items.map((x, i) => (x ? <button type="button" role="menuitem" key={i} disabled={x.disabled} onClick={() => { box.current!.hidePopover(); x.run(); }}>{x.icon && <Icon n={x.icon} />}<span>{x.label}</span>{x.tail && <span className="tail">{x.tail}</span>}</button> : <hr key={i} />))}</div></>;
}

// Dialog bawaan: fokus terkurung, Escape menutup. Menutup diberi animasi singkat.
type CloseFn = (after?: () => void) => void;
function Modal({ kind = 'modal', onClose, label, children, locked }: { kind?: string; onClose: () => void; label: string; children: ReactNode | ((close: CloseFn) => ReactNode); locked?: boolean }) {
  const d = useRef<HTMLDialogElement>(null), going = useRef(false), opener = useRef<Element | null>(document.activeElement);
  const close: CloseFn = (after) => {
    if (going.current) return; going.current = true; d.current!.dataset.closing = '';
    setTimeout(() => { shut = Date.now(); d.current?.close(); (after || onClose)(); }, 170);
  };
  useIsoLayoutEffect(() => {
    const el = d.current!, restoreTo = opener.current as HTMLElement | null; el.showModal(); const target = el.querySelector<HTMLElement>('[data-autofocus], [autofocus], input, select, textarea') || el.querySelector<HTMLElement>('button'); (target || el).focus({ preventScroll: true });
    return () => { el.close(); if (restoreTo?.isConnected) restoreTo.focus({ preventScroll: true }); };
  }, []);
  return <dialog className={kind} ref={d} tabIndex={-1} aria-label={label} onCancel={(e) => { e.preventDefault(); if (!locked) close(); }} onPointerDown={(e) => { if (e.target === d.current && !locked) close(); }}>{typeof children === 'function' ? children(close) : children}</dialog>;
}
const Head = ({ title, sub, onClose, lead, children }: { title: ReactNode; sub?: ReactNode; onClose: CloseFn; lead?: ReactNode; children?: ReactNode }) => <div className="d-head">{lead}<div className="grow"><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{children}<Btn kind="ghost" size="sm" icon="x" label="Tutup" onClick={() => onClose()} /></div>;

interface ToastItem { id: number; text: string; link?: [string, string]; }
// Kabar singkat. Lapisan popover, supaya tetap terlihat di atas dialog.
let toasts: ToastItem[] = [], toastSeq = 0, drawToasts: () => void = () => {};
function toast(text: string, link?: [string, string]) { const id = ++toastSeq; toasts = [...toasts, { id, text, link }].slice(-3); drawToasts(); if (!link) setTimeout(() => dropToast(id), 6000); }
function dropToast(id: number) { toasts = toasts.filter((t) => t.id !== id); drawToasts(); }
function Toasts() {
  const box = useRef<HTMLDivElement>(null), [revision, set] = useState(0);
  drawToasts = () => set((n) => n + 1);
  useEffect(() => { const el = box.current!; if (el.matches(':popover-open')) el.hidePopover(); if (toasts.length) el.showPopover(); }, [revision]);
  return <div className="toasts" ref={box} {...({ popover: 'manual' } as Record<string, unknown>)} role="status">{toasts.map((t) => <div className="toast" key={t.id}><Icon n="check" /><div className="grow">{t.text}{t.link && <> <a href={t.link[0]} onClick={() => dropToast(t.id)}>{t.link[1]}</a></>}</div><button type="button" aria-label="Tutup kabar" onClick={() => dropToast(t.id)}><Icon n="x" s={14} /></button></div>)}</div>;
}

function Field({ label, error, hint, children, id }: { label: ReactNode; error?: string; hint?: string; children?: ReactNode; id: string }) {
  return <div className="field"><label htmlFor={id}>{label}</label>{children}{error ? <p className="err" id={`${id}-err`}>{error}</p> : hint && <p className="hint">{hint}</p>}</div>;
}

interface ChartDatum { k: string; t: string; full: string; v: number; }
// Grafik batang satu seri. Nilai muncul saat diarahkan atau difokus, dan juga ada sebagai teks untuk pembaca layar.
function BarChart({ data, label, height = 180, onPick }: { data: ChartDatum[]; label: string; height?: number; onPick?: (k: string) => void }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(600), [at, setAt] = useState<number | null>(null);
  useIsoLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width))); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const top = Math.max(1, ...data.map((d) => d.v)), step = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(top / 2))).find((s) => s * 2 >= top) || top, max = step * 2;
  const L0 = 44, H = height - 22, slot = (w - L0) / data.length, bw = Math.min(36, slot * .6);
  const short = (n: number) => (n >= 1e6 ? `${num(Math.round(n / 1e5) / 10)} jt` : n >= 1e3 ? `${num(Math.round(n / 1e3))} rb` : num(n));
  const shape = (x: number, h: number) => { const r = Math.min(4, h), y = H - h; return `M${x} ${H}V${y + r}a${r} ${r} 0 0 1 ${r} -${r}h${bw - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${H}Z`; };
  return <div ref={box} style={{ position: 'relative' }}><svg className="chart" viewBox={`0 0 ${w} ${height}`} height={height} role="group" aria-label={label}>
    {[0, 1, 2].map((i) => <g key={i}><line x1={L0} x2={w} y1={H - (H - 14) * (i / 2)} y2={H - (H - 14) * (i / 2)} /><text x={L0 - 8} y={H - (H - 14) * (i / 2) + 4} textAnchor="end">{short(step * i)}</text></g>)}
    {data.map((d, i) => { const x = L0 + slot * i + (slot - bw) / 2, h = (d.v / max) * (H - 14); return <g className="kolom-b" key={d.k} tabIndex={0} role={onPick ? 'button' : 'img'} aria-label={`${d.full}: ${rp(d.v)}`} onPointerEnter={() => setAt(i)} onPointerLeave={() => setAt(null)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => onPick?.(d.k)} onKeyDown={(e) => { if (e.key === 'Enter' && onPick) onPick(d.k); }}>
        <rect x={L0 + slot * i + 2} y="2" width={slot - 4} height={H - 2} fill="transparent" rx="6" />{d.v > 0 && <path d={shape(x, Math.max(2, h))} />}<text x={x + bw / 2} y={height - 5} textAnchor="middle">{d.t}</text></g>; })}
  </svg>{at !== null && data[at] && <div className="tip" style={{ position: 'absolute', left: `${Math.min(w - 150, Math.max(0, L0 + slot * at + slot / 2 - 70))}px`, top: 0 }} aria-hidden="true"><b>{rp(data[at].v)}</b>{data[at].full}</div>}</div>;
}

// Kerangka aplikasi, pencarian cepat, rute, dan penyimpanan lokal (backend simulasi).
function save() { savePreviewLedger(L); }
function load() { L = initializePreviewLedger(L.kind); }
function resetDemo() { resetPreviewLedger(L.kind); location.hash = '#/'; location.reload(); }

const NAV: [string, string, string][] = [['', 'Ringkasan', 'home'], ['tagihan', 'Tagihan', 'bill'], ['warga', 'Warga', 'users'], ['meter', 'Meter air', 'drop'], ['kuitansi', 'Kuitansi', 'receipt'], ['laporan', 'Laporan', 'chart'], ['pengaturan', 'Pengaturan', 'gear']];
const badge = (k: string) => (k === 'tagihan' ? L.houses.filter((h) => L.state(h).can.length).length : k === 'meter' ? L.unread().length : 0);
const route = () => { const [, page = '', ...rest] = (typeof window === 'undefined' ? '' : window.location.hash).split('/'); return { page, arg: rest.length ? decodeURIComponent(rest.join('/')) : null }; };

function Pending() {
  const w = L.wait, r = mem.done ? L.receipt(mem.done) : null;
  const check = () => { const { h } = w!; settle(); go(`#/tagihan/${h}`); bump(); };
  return <>{w && <Note kind="bad" action={<Btn size="sm" onClick={check}>Periksa sekarang</Btn>}><b>Rumah {L.house(w.h).no}, {rp(w.total)}: belum pasti tercatat.</b> Jangan terima uang lagi sebelum diperiksa.</Note>}
    {r && <Note kind="ok" action={<Btn size="sm" kind="ghost" onClick={() => { mem.done = null; bump(); }}>Tutup</Btn>}><b>Rumah {r.houseNo}: {rp(r.total)} tercatat</b> pada <a className="link" href={`#/kuitansi/${r.no}`}>kuitansi {noText(r.no)}</a>.</Note>}</>;
}

interface CommandItem { g: string; icon: string; t: string; s?: string; to: string; }
function Command({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), t = q.trim();
  const pages: CommandItem[] = NAV.map(([k, n, i]) => ({ g: 'Buka', icon: i, t: n, to: `#/${k}` })).concat([{ g: 'Aksi', icon: 'plus', t: 'Tambah warga', to: '#/warga/baru' }, { g: 'Aksi', icon: 'lock', t: 'Tutup buku', to: '#/laporan/tutup' }]);
  const houses: CommandItem[] = t ? L.houses.filter((h) => hit(h, t)).sort((a, b) => Number(sameKey(b.no) === sameKey(t)) - Number(sameKey(a.no) === sameKey(t))).slice(0, 6).map((h) => ({ g: 'Rumah', icon: 'wallet', t: `${h.no} · ${h.name}`, s: L.state(h).due ? `Sisa ${rp(L.state(h).due)}` : houseStatus(h).text, to: `#/tagihan/${h.id}` })) : [];
  const slips: CommandItem[] = t ? [...L.receipts].reverse().filter((r) => hitSlip(r, t)).slice(0, 4).map((r) => ({ g: 'Kuitansi', icon: 'receipt', t: `${noText(r.no)} · ${r.name}`, s: rp(r.total), to: `#/kuitansi/${r.no}` })) : [];
  const list = [...houses, ...slips, ...pages.filter((p) => !t || match(p.t, t))], i = Math.min(at, list.length - 1);
  useEffect(() => { document.getElementById(`opt${i}`)?.scrollIntoView({ block: 'nearest' }); }, [i]);
  return <Modal kind="modal cmd" label="Cari dan lompat" onClose={onClose}>{(close) => {
    const pick = (x: CommandItem) => close(() => { onClose(); go(x.to); });
    const keys = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i + 1) % (list.length || 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i - 1 + list.length) % (list.length || 1)); } else if (e.key === 'Enter' && list[i] && !e.repeat) { e.preventDefault(); pick(list[i]); } };
    return <><div className="d-head"><Icon n="search" /><input className="grow" autoFocus aria-label="Cari rumah, nama, kuitansi, atau halaman" placeholder="Cari rumah, nama, kuitansi, atau halaman" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={list[i] ? `opt${i}` : ''} value={q} onInput={(e) => { setQ(e.currentTarget.value); setAt(0); }} onKeyDown={keys} /><kbd>Esc</kbd></div>
      <div className="d-body" id="cmd-list" role="listbox" aria-label="Hasil">{list.length ? list.map((x, n) => <React.Fragment key={n}>{list[n - 1]?.g !== x.g && <h3 role="presentation">{x.g}</h3>}<button type="button" className="opt" id={`opt${n}`} role="option" tabIndex={-1} aria-selected={n === i} onPointerMove={() => setAt(n)} onClick={() => pick(x)}><Icon n={x.icon} /><span className="grow">{x.t}</span>{x.s && <small>{x.s}</small>}</button></React.Fragment>) : <Empty title="Tidak ada yang cocok">Coba nomor rumah, nama kepala keluarga, atau nomor kuitansi.</Empty>}</div></>;
  }}</Modal>;
}

function App() {
  const [, set] = useState(0), [at, setAt] = useState<{ page: string; arg: string | null }>({ page: '', arg: null }), [cmd, setCmd] = useState(false), [more, setMore] = useState(false);
  useIsoLayoutEffect(() => { setAt(route()); }, []);
  root = () => { save(); set((n) => n + 1); };
  useEffect(() => {
    const move = () => { setAt(route()); setMore(false); };
    const keys = (e: globalThis.KeyboardEvent) => { const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName); if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !document.querySelector('dialog[open]'))) { e.preventDefault(); setCmd(true); } };
    addEventListener('hashchange', move); addEventListener('keydown', keys); return () => { removeEventListener('hashchange', move); removeEventListener('keydown', keys); };
  }, []);
  const { page, arg } = at, here = NAV.find((n) => n[0] === page) || NAV[0];
  // Ganti halaman: judul dan posisi gulir ikut pindah. Fokus judul hanya di halaman mandiri agar iframe tidak merebut fokus halaman induk.
  useIsoLayoutEffect(() => { document.title = `${here[1]} · RT-Billing`; scrollTo(0, 0); if (window.parent === window && !document.querySelector('dialog[open]')) document.getElementById('judul')?.focus({ preventScroll: true }); }, [here, page]);
  const Page = ({ '': Ringkasan, tagihan: Tagihan, warga: Warga, meter: Meter, kuitansi: Kuitansi, laporan: Laporan, pengaturan: Pengaturan } as Record<string, React.ComponentType<{ arg: string | null }>>)[page] || Ringkasan;
  const link = ([k, t, i]: [string, string, string]) => { const n = badge(k); return <a key={k} href={`#/${k}`} aria-current={page === k ? 'page' : undefined}><Icon n={i} />{t}{n > 0 && <span className="n">{n}<span className="sr"> menunggu</span></span>}</a>; };
  const logo = <span className="logo" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="7" width="4" height="8" rx="1" /><rect x="6" y="1" width="4" height="14" rx="1" /><rect x="11" y="10" width="4" height="5" rx="1" opacity=".55" /></svg></span>;
  return <><a className="lompat" href="#isi" onClick={(e) => { e.preventDefault(); document.getElementById('isi')?.focus(); }}>Lompat ke isi</a>
    <div className="app">
      <aside className="side"><div className="org">{logo}<div className="grow"><b>{L.rt.name}</b><span>{L.rt.place}</span></div></div>
        <button type="button" className="cari" onClick={() => setCmd(true)}><Icon n="search" /><span>Cari…</span><kbd>Ctrl K</kbd></button>
        <nav className="nav" aria-label="Utama">{NAV.map(link)}</nav>
        <div className="sisa"><p className="demo">Data rekaan, tersimpan di browser ini. <a className="link" href="/">Halaman depan</a></p><div className="me"><span className="avatar" aria-hidden="true">{L.rt.officer.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span><div className="grow"><b>{L.rt.officer}</b><div className="muted">Bendahara</div></div></div></div></aside>
      <div className="kolom">
        <header className="top">{logo}<b>{L.rt.name}</b><Btn kind="ghost" icon="search" label="Cari" onClick={() => setCmd(true)} /></header>
        <main id="isi" tabIndex={-1}><div className="halaman" key={page}><Pending /><Page arg={arg} /></div></main>
      </div>
      <nav className="tabbar" aria-label="Utama (ponsel)">{[NAV[0], NAV[1], NAV[3], NAV[4]].map(([k, t, i]) => <a key={k} href={`#/${k}`} aria-current={page === k ? 'page' : undefined}><Icon n={i} s={20} />{t}</a>)}<button type="button" aria-current={['warga', 'laporan', 'pengaturan'].includes(page) ? 'page' : undefined} onClick={() => setMore(true)}><Icon n="more" s={20} />Lainnya</button></nav>
    </div>
    {more && <Modal label="Menu lainnya" onClose={() => setMore(false)}>{(close) => <><Head title="Lainnya" sub={`${L.rt.name} · ${L.rt.officer}`} onClose={close} /><div className="d-body"><nav className="nav" aria-label="Lainnya">{[NAV[2], NAV[5], NAV[6]].map(link)}<a href="/"><Icon n="left" />Halaman depan</a></nav></div></>}</Modal>}
    {cmd && <Command onClose={() => setCmd(false)} />}
    <Toasts /></>;
}

// Ringkasan, Tagihan, dan Warga.

/* ── Ringkasan ── */
const TILE: [string, string][] = [['late', 'Tunggakan'], ['open', 'Belum dibayar'], ['part', 'Sebagian'], ['meter', 'Menunggu meter'], ['paid', 'Lunas']];
const tileKind = (h: House) => { const k = houseStatus(h).kind; return k === 'sending' ? 'unsure' : k === 'none' || k === 'zero' ? 'meter' : k; };

function Denah() {
  const [only, setOnly] = useState<string | null>(null), tip = useRef<HTMLDivElement>(null);
  const all = L.houses.map((h) => ({ h, s: L.state(h), k: tileKind(h) }));
  const show = (e: { currentTarget: HTMLButtonElement }, x: { h: House; s: HouseState; k: string }) => {
    const t = tip.current!, r = e.currentTarget.getBoundingClientRect(), st = houseStatus(x.h, x.s);
    t.replaceChildren(Object.assign(document.createElement('b'), { textContent: `Rumah ${x.h.no}` }), `${x.h.name}`, document.createElement('br'), `${st.text}${x.s.due ? ` · sisa ${rp(x.s.due)}` : ''}`);
    t.showPopover(); t.style.left = `${Math.min(innerWidth - t.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - t.offsetWidth / 2))}px`; t.style.top = `${r.top - t.offsetHeight - 6 > 4 ? r.top - t.offsetHeight - 6 : r.bottom + 6}px`;
  };
  const hide = () => tip.current?.matches(':popover-open') && tip.current.hidePopover();
  useEffect(() => { addEventListener('scroll', hide, { passive: true }); return () => removeEventListener('scroll', hide); }, []);
  return <section className="card" aria-labelledby="h-denah"><header><div><h2 id="h-denah">Denah tagihan</h2><p>Satu petak satu rumah. Ketuk untuk menerima pembayaran.</p></div></header><div className="isi">
    <div className="legend" role="group" aria-label="Sorot status">{TILE.map(([k, t]) => <button type="button" key={k} aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}><span className={cx('sw', k)} aria-hidden="true"></span>{t}<b>{all.filter((x) => x.k === k).length}</b></button>)}</div>
    <div className="denah">{all.map((x) => <button type="button" key={x.h.id} className={cx('petak', x.k)} style={x.k === 'part' ? { '--share': `${Math.round((x.s.paid / (x.s.billed || 1)) * 100)}%` } as React.CSSProperties : undefined} data-dim={only && only !== x.k ? '' : undefined} aria-label={`Rumah ${x.h.no}, ${x.h.name}, ${houseStatus(x.h, x.s).text}`} onClick={() => { hide(); go(`#/tagihan/${x.h.id}`); }} onPointerEnter={(e) => e.pointerType === 'mouse' && show(e, x)} onPointerLeave={hide} onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(e, x)} onBlur={hide}>{shortNo(x.h.no)}</button>)}</div>
  </div><div className="tip" {...({ popover: 'manual' } as Record<string, unknown>)} ref={tip} aria-hidden="true"></div></section>;
}

const EmptyStart = () => <section className="card"><Empty icon="users" title="Belum ada data" action={<div className="row"><Btn kind="primary" icon="plus" href="#/warga/baru">Tambah warga</Btn><Btn href="#/pengaturan">Atur iuran</Btn></div>}>Tambahkan warga dan iuran, lalu buat tagihan bulan pertama. Angka akan muncul di sini.</Empty></section>;

function Ringkasan() {
  const p = L.period;
  if (!p) return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Ringkasan</h1></div></div><EmptyStart /></>;
  const t = L.totals(p), arr = L.arrears(), old = arr.reduce((s, x) => s + x.s.lateDue, 0), month = monthOf(TODAY), bln = MONTHS[+p.slice(5) - 1];
  const unread = L.unread().length, can = L.houses.filter((h) => L.state(h).can.length).length, closable = L.closable, pct = t.billed ? Math.round((t.got / t.billed) * 100) : 0;
  const todo: [string, string, string, () => void][] = [];
  if (arr.length) todo.push(['alert', `${arr.length} rumah menunggak`, `${rp(old)} dari bulan sebelumnya`, () => { mem.f = 'late'; mem.q = ''; go('#/tagihan'); }]);
  if (unread) todo.push(['drop', `${unread} meter belum diisi`, 'Tagihan air belum bisa dihitung', () => go('#/meter')]);
  if (closable) todo.push(['lock', `Buku ${periodName(closable)} belum ditutup`, `${num(L.sheet(closable).n)} kuitansi, ${rp(L.sheet(closable).total)}`, () => go('#/laporan/tutup')]);
  if (can) todo.push(['wallet', `${can} rumah bisa ditagih`, 'Semua bulan sampai sekarang', () => { mem.f = 'todo'; mem.q = ''; go('#/tagihan'); }]);
  const months = [...new Set(L.periods.filter((m) => m <= month).concat(month))].slice(-6).map((m) => ({ k: m, t: MONTHS[+m.slice(5) - 1].slice(0, 3), full: periodName(m), v: L.cash(m).total }));
  const last = L.receipts.slice(-5).reverse();
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Ringkasan</h1><p>Tagihan {periodName(p)} · hari ini {dateText(TODAY)}</p></div>
      <div className="row"><Btn icon="drop" href="#/meter">Isi meter</Btn><Btn kind="primary" icon="plus" onClick={() => { mem.f = 'todo'; mem.q = ''; go('#/tagihan'); }}>Terima pembayaran</Btn></div></div>
    <section className="card hero" aria-label={`Penagihan ${periodName(p)}`}>
      <div><p className="muted">Terkumpul untuk {bln}</p><p className="big">{rp(t.got)}</p><p className="muted">dari <b className="num">{rp(t.billed)}</b> yang ditagih</p>
        <Bar v={t.got} of={t.billed} label={`${pct}% terkumpul`} /><div className="pair"><span><b>{pct}%</b> <span className="muted">· {rp(t.left)} belum masuk</span></span><span className="muted">{t.houses - t.openHouses} dari {t.houses} rumah lunas untuk {bln}</span></div></div>
      <div><div className="dues">{t.dues.map((d) => <div className="due-row" key={d.id}><span>{d.name} <span className="muted">· {d.n}/{d.of} lunas{d.unread ? `, ${d.unread} menunggu meter` : ''}</span></span><b>{rp(d.got)}</b><Bar v={d.got} of={d.billed} label={`${d.name}: ${rp(d.got)} dari ${rp(d.billed)}`} /></div>)}</div></div>
    </section>
    <div className="cols"><div className="stack"><Denah />
        <section className="card" aria-labelledby="h-in"><header><div><h2 id="h-in">Uang masuk per bulan</h2><p>Menurut bulan pembukuan. {periodName(month)}: <b className="num">{rp(L.cash(month).total)}</b></p></div><Btn size="sm" href="#/laporan">Buka laporan</Btn></header><div className="isi"><BarChart data={months} label="Uang masuk enam bulan terakhir" onPick={(m) => { mem.lm = m; go('#/laporan'); }} /></div></section></div>
      <div className="stack"><section className="card" aria-labelledby="h-todo"><header><h2 id="h-todo">Perlu tindakan</h2></header>{todo.length ? <ul className="list">{todo.map(([i, a, b, run]) => <li key={a}><button type="button" className="baris-link" onClick={run}><Icon n={i} /><span className="t"><span>{a}</span><small>{b}</small></span><Icon n="right" /></button></li>)}</ul> : <Empty icon="check" title="Semua beres">Tidak ada yang menunggu Anda.</Empty>}</section>
        <section className="card" aria-labelledby="h-last"><header><h2 id="h-last">Pembayaran terakhir</h2><a className="link" href="#/kuitansi">Semua</a></header><ul className="list">{last.map((r) => <li key={r.no}><a className="baris-link" href={`#/kuitansi/${r.no}`}><Plate no={r.houseNo} /><span className="t"><span>{r.name}</span><small>{dateShort(r.on)} · {noText(r.no)}{r.void ? ' · dibatalkan' : ''}</small></span>{r.void ? <s className="muted num">{rp(r.total)}</s> : <b>{rp(r.total)}</b>}</a></li>)}</ul></section></div></div></>;
}

/* ── Tagihan ── */
const cell = (b: Bill | undefined) => { if (!b) return <span className="muted">–</span>; const k = L.status(b); return k === 'meter' ? <span className="muted">menunggu meter</span> : k === 'zero' ? <span className="muted">tidak ada</span> : k === 'paid' ? <span className="muted" title="Lunas">{num(b.amount ?? 0)} <span style={{ color: 'var(--ok)' }}>✓</span><span className="sr"> lunas</span></span> : k === 'part' ? <>{num(L.left(b))}<span className="kecil">sisa dari {num(b.amount ?? 0)}</span></> : num(b.amount ?? 0); };

function CreatePeriod({ p, onClose }: { p: string; onClose: () => void }) {
  const [err, setErr] = useState(''), houses = L.houses.filter((h) => h.active).length, dues = L.dues.filter((d) => d.active && d.rate > 0);
  return <Modal label={`Buat tagihan ${periodName(p)}`} onClose={onClose}>{(close) => <><Head title={`Buat tagihan ${periodName(p)}`} onClose={close} /><div className="d-body"><p>{houses} rumah aktif akan ditagih:</p><ul className="list card">{dues.map((d) => <li className="baris-link" key={d.id}><span className="t">{d.name}</span><b>{d.unit ? `${rp(d.rate)} per ${d.unit}` : rp(d.rate)}</b></li>)}</ul><p className="muted">Tagihan air dihitung setelah meter diisi. Selama belum ada meter atau pembayaran, bulan ini masih bisa diurungkan.</p>{err && <Note kind="bad">{err}</Note>}</div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>Batal</Btn><Btn kind="primary" onClick={() => { try { const n = L.createPeriod(p); bump(); close(); toast(`${num(n)} tagihan ${periodName(p)} dibuat.`); } catch (e) { setErr((e as Error).message); } }}>Buat tagihan</Btn></div></div></>}</Modal>;
}

function Tagihan({ arg }: { arg: string | null }) {
  const [make, setMake] = useState(false), per = mem.p && L.periods.includes(mem.p) ? mem.p : L.period, house = arg ? L.house(arg) : null;
  if (!per) return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Tagihan</h1></div></div><EmptyStart /></>;
  const l = queue(), t = L.totals(per), dues = L.dues.filter((d) => t.dues.some((x) => x.id === d.id)), wide = dues.length <= 4, q = mem.q.trim(), next = nextPeriod(L.newest), unbilled = L.unbilled().length;
  const states = L.houses.map((h) => L.state(h));
  const undo = () => { const p = L.newest; try { L.undoPeriod(p); mem.p = null; bump(); toast(`Tagihan ${periodName(p)} diurungkan.`); } catch (e) { toast((e as Error).message); } };
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Tagihan</h1><p>{periodName(per)} · {t.houses} rumah</p></div>
      <div className="row"><Menu label="Pilih bulan tagihan" trigger={<><Icon n="calendar" />{periodName(per)}<Icon n="down" /></>} items={[...L.periods].reverse().map((p) => ({ label: periodName(p), tail: L.isClosed(p) ? 'buku ditutup' : p === L.period ? 'berjalan' : '', run: () => { mem.p = p; bump(); } }))} />
        <Menu end label="Tindakan lain" items={[{ icon: 'plus', label: `Buat tagihan ${periodName(next)}`, disabled: next > nextPeriod(monthOf(TODAY)), run: () => setMake(true) }, { icon: 'users', label: 'Tagihkan warga baru', tail: unbilled ? `${unbilled} rumah` : 'tidak ada', disabled: !unbilled, run: () => { const n = L.completePeriod(); bump(); toast(`${n} rumah ditambahkan ke tagihan.`); } }, null, { icon: 'x', label: `Urungkan ${periodName(L.newest)}`, disabled: !L.canUndo(L.newest), run: undo }]} /></div></div>
    <dl className="stats"><Stat label="Ditagih" value={rp(t.billed)} /><Stat label="Terkumpul" value={rp(t.got)} /><Stat label="Belum masuk" value={rp(t.left)} /><Stat label="Rumah lunas" value={`${t.houses - t.openHouses} / ${t.houses}`} /></dl>
    <section className="card" aria-label="Daftar tagihan">
      <div className="tools"><Seg label="Saring tagihan" value={q ? null : mem.f} options={FILTERS.map(([k, n, f]) => [k, n, states.filter(f).length] as SegOption)} onPick={(k) => { mem.f = k; mem.q = ''; bump(); }} />
        <div className="row"><label className="search"><span className="sr">Cari nomor rumah, nama, atau telepon</span><Icon n="search" /><input className="input" type="search" autoComplete="off" placeholder="Cari rumah atau nama" value={mem.q} onInput={(e) => { mem.q = e.currentTarget.value; bump(); }} onKeyDown={(e) => { if (e.key === 'Enter' && q && l.length && (l.length === 1 || exact(l[0].h))) go(`#/tagihan/${l[0].h.id}`); if (e.key === 'Escape' && mem.q) { e.preventDefault(); mem.q = ''; bump(); } }} /></label>
          <Menu end label="Urutkan" trigger={<>Urut: {mem.sort === 'due' ? 'sisa terbesar' : 'nomor rumah'}<Icon n="down" /></>} items={[{ label: 'Nomor rumah', run: () => { mem.sort = 'no'; bump(); } }, { label: 'Sisa terbesar', run: () => { mem.sort = 'due'; bump(); } }]} /></div></div>
      {l.length ? <><div className="tabel-wrap" role="region" aria-label="Tabel tagihan" tabIndex={0}><table className="tabel"><thead><tr><th scope="col">Rumah</th><th scope="col">Kepala keluarga</th>{wide ? dues.map((d) => <th scope="col" className="r" key={d.id}>{d.name}</th>) : <th scope="col" className="r">Iuran {periodShort(per)}</th>}<th scope="col">Status</th><th scope="col" className="r">Sisa semua bulan</th></tr></thead>
        <tbody>{l.map(({ h, s }) => { const bills = L.billsOf(h.id, per), st = houseStatus(h, s); return <tr key={h.id} data-go aria-selected={arg === h.id} onClick={(e) => { if (!(e.target as Element).closest('a')) go(`#/tagihan/${h.id}`); }}>
          <td className="m-lead"><Plate no={h.no} /></td>
          <td className="m-main"><a className="nama" href={`#/tagihan/${h.id}`}>{h.name}</a><span className="kecil sm-only">{st.text}</span></td>
          {wide ? dues.map((d) => <td className="r" key={d.id}>{cell(bills.find((b) => b.d === d.id))}</td>) : <td className="r">{rp(bills.reduce((a, b) => a + (b.amount || 0), 0))}<span className="kecil">{bills.filter((b) => b.amount && !L.left(b)).length} dari {bills.filter((b) => b.amount).length} lunas</span></td>}
          <td><Pill kind={st.kind}>{st.text}</Pill></td>
          <td className="r m-end">{s.due ? <b>{rp(s.due)}</b> : <span className="muted">–</span>}</td></tr>; })}</tbody></table></div>
        <p className="foot" role="status">{q ? `${plural(l.length, 'rumah')} cocok dari ${L.houses.length}` : COUNT[mem.f](l)}</p></>
      : <Empty title={q ? `Tidak ada rumah yang cocok dengan “${q}”` : 'Tidak ada rumah di saringan ini'} action={<Btn onClick={() => { mem.q = ''; mem.f = 'all'; bump(); }}>Tampilkan semua rumah</Btn>}>Coba nomor rumah, nama, atau empat angka telepon.</Empty>}
    </section>
    {make && <CreatePeriod p={next} onClose={() => setMake(false)} />}
    {house && <PaySheet key={house.id} h={house} />}</>;
}

/* ── Warga ── */
function HouseForm({ h, onClose, onSaved }: { h?: House | null; onClose: () => void; onSaved?: (id: string) => void }) {
  const [v, setV] = useState<HouseFormValues>(() => (h ? { no: h.no, name: h.name, phone: h.phone, active: h.active } : { no: '', name: '', phone: '', active: true })), [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof HouseFormValues) => (e: ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: k === 'active' ? e.target.checked : e.currentTarget.value });
  const input = (k: 'no' | 'name' | 'phone', label: string, extra: { hint?: string; type?: string; inputMode?: 'tel'; autoFocus?: boolean } = {}) => <Field id={`w-${k}`} label={label} error={err[k]} hint={extra.hint}><input className="input" id={`w-${k}`} value={v[k]} onInput={set(k)} aria-invalid={!!err[k]} aria-describedby={err[k] ? `w-${k}-err` : undefined} autoComplete="off" {...(extra as Record<string, unknown>)} /></Field>;
  return <Modal label={h ? 'Ubah warga' : 'Tambah warga'} onClose={onClose}>{(close) => <form className="d-wrap" noValidate onSubmit={(e) => { e.preventDefault(); const r = L.saveHouse(h?.id, v); if (r.errors) { setErr(r.errors); document.getElementById(`w-${Object.keys(r.errors)[0]}`)?.focus(); return; } bump(); close(() => { onClose(); onSaved?.(r.id!); }); }}>
    <Head title={h ? 'Ubah warga' : 'Tambah warga'} onClose={close} />
    <div className="d-body">{input('no', 'Nomor atau alamat rumah', { autoFocus: true, hint: 'Contoh: 12A atau Gg. Melati 4' })}{input('name', 'Nama kepala keluarga')}{input('phone', 'Telepon', { type: 'tel', inputMode: 'tel', hint: 'Boleh dikosongkan.' })}
      <label className="row"><input type="checkbox" className="switch" checked={v.active} onChange={set('active')} />Aktif ditagih tiap bulan</label></div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>Batal</Btn><button type="submit" className="btn primary">Simpan</button></div></div></form>}</Modal>;
}

function HouseSheet({ h }: { h: House }) {
  const [edit, setEdit] = useState(false), s = L.state(h), st = houseStatus(h, s), slips = L.receipts.filter((r) => r.h === h.id).reverse(), open = [...s.open];
  return <Modal kind="sheet" label={`Rumah ${h.no}, ${h.name}`} onClose={() => go('#/warga')}>{(close) => <><Head lead={<Plate no={h.no} lg />} title={h.name} sub={h.phone || 'Telepon belum diisi'} onClose={close} />
    <div className="d-body">
      <div className="row"><Pill kind={h.active ? st.kind : 'none'}>{h.active ? st.text : 'Tidak aktif'}</Pill><span className="grow"></span><Btn size="sm" onClick={() => setEdit(true)}>Ubah data</Btn></div>
      <dl className="stats"><Stat label="Harus dibayar" value={rp(s.due)} /><Stat label="Kuitansi berlaku" value={slips.filter((r) => !r.void).length} /></dl>
      <section className="card"><header><h2>Belum dibayar</h2></header>{open.length ? <ul className="list">{open.map((b) => <li className="baris-link" key={b.id}><span className="t"><span>{b.due}</span><small>{periodName(b.p)}{billNote(b) ? ` · ${billNote(b)}` : ''}</small></span>{b.amount === null ? <span className="muted">menunggu meter</span> : <b>{rp(L.left(b))}</b>}</li>)}</ul> : <p className="foot">Tidak ada yang menunggu dibayar.</p>}</section>
      <section className="card"><header><h2>Riwayat kuitansi</h2></header>{slips.length ? <ul className="list">{slips.map((r) => <li key={r.no}><a className="baris-link" href={`#/kuitansi/${r.no}`}><span className="t"><span className="mono">{noText(r.no)}</span><small>{dateText(r.on)}{r.void ? ' · dibatalkan' : ''}</small></span><b className={r.void ? 'muted' : ''}>{rp(r.total)}</b><Icon n="right" /></a></li>)}</ul> : <p className="foot">Belum pernah membayar.</p>}</section>
    </div>
    <div className="d-foot"><div className="acts"><Btn kind="primary" size="lg" disabled={!s.can.length} href={s.can.length ? `#/tagihan/${h.id}` : undefined}>{s.can.length ? `Terima pembayaran` : 'Tidak ada yang bisa dibayar'}</Btn></div></div>
    {edit && <HouseForm h={h} onClose={() => setEdit(false)} onSaved={() => toast('Data warga disimpan.')} />}</>}</Modal>;
}

function Warga({ arg }: { arg: string | null }) {
  const house = arg && arg !== 'baru' ? L.house(arg) : null, q = mem.wq.trim();
  const F: [string, string, (h: House) => boolean][] = [['active', 'Aktif', (h) => h.active], ['off', 'Tidak aktif', (h) => !h.active], ['all', 'Semua', () => true]];
  const pick = F.find((f) => f[0] === mem.wf) || F[2], l = L.houses.filter((h) => (q ? hit(h, q) : pick[2](h)));
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Warga</h1><p>{L.houses.filter((h) => h.active).length} rumah aktif</p></div><Btn kind="primary" icon="plus" href="#/warga/baru">Tambah warga</Btn></div>
    <section className="card" aria-label="Daftar warga"><div className="tools"><Seg label="Saring warga" value={q ? null : mem.wf} options={F.map(([k, n, f]) => [k, n, L.houses.filter(f).length] as SegOption)} onPick={(k) => { mem.wf = k; mem.wq = ''; bump(); }} />
      <label className="search"><span className="sr">Cari warga</span><Icon n="search" /><input className="input" type="search" autoComplete="off" placeholder="Cari rumah, nama, telepon" value={mem.wq} onInput={(e) => { mem.wq = e.currentTarget.value; bump(); }} /></label></div>
      {l.length ? <><div className="tabel-wrap" role="region" aria-label="Tabel warga" tabIndex={0}><table className="tabel"><thead><tr><th scope="col">Rumah</th><th scope="col">Kepala keluarga</th><th scope="col">Telepon</th><th scope="col">Status</th><th scope="col" className="r">Harus dibayar</th></tr></thead><tbody>{l.map((h) => { const s = L.state(h), st = houseStatus(h, s); return <tr key={h.id} data-go aria-selected={arg === h.id} onClick={(e) => { if (!(e.target as Element).closest('a')) go(`#/warga/${h.id}`); }}>
        <td className="m-lead"><Plate no={h.no} /></td><td className="m-main"><a className="nama" href={`#/warga/${h.id}`}>{h.name}</a><span className="kecil sm-only">{h.active ? st.text : 'Tidak aktif'}</span></td><td className="mono">{h.phone || '–'}</td><td><Pill kind={h.active ? st.kind : 'none'}>{h.active ? st.text : 'Tidak aktif'}</Pill></td><td className="r m-end">{s.due ? rp(s.due) : <span className="muted">–</span>}</td></tr>; })}</tbody></table></div><p className="foot" role="status">{plural(l.length, 'rumah')}</p></>
      : <Empty icon="users" title={L.houses.length ? 'Tidak ada warga yang cocok' : 'Belum ada warga'} action={<Btn href="#/warga/baru" icon="plus">Tambah warga</Btn>}>{L.houses.length ? 'Periksa ejaan nama atau nomor rumah.' : 'Data rumah menjadi dasar setiap tagihan.'}</Empty>}</section>
    {arg === 'baru' && <HouseForm onClose={() => go('#/warga')} onSaved={(id) => { toast('Warga ditambahkan.'); go(`#/warga/${id}`); }} />}
    {house && <HouseSheet key={house.id} h={house} />}</>;
}

// Pembayaran, kuitansi, meter, laporan, pengaturan.

/* ── Lembar kuitansi ── */
interface PaperData {
  items: { bill: string; due: string; p: string; amount: number; of: number | null; left: number; note: string }[];
  total: number;
  name: string;
  houseNo: string;
  on: string;
  at?: string;
  by?: string;
  late?: string;
  void?: { reason: string; at: string; by: string; booked: string } | null;
  no?: number;
  dates?: { at: string; from: string; to: string; reason: string; by: string }[];
}
function Paper({ r, draft }: { r: PaperData; draft?: boolean }) {
  const months = [...new Set(r.items.map((x) => x.p))].sort();
  return <article className={cx('paper', r.void && 'void')} aria-label={draft ? 'Pratinjau kuitansi' : `Kuitansi ${noText(r.no!)}`}>
    <header><div><b>{L.rt.name}</b><small>{L.rt.place}</small></div><div className="right"><b className="mono">{draft ? 'DRAF' : noText(r.no!)}</b><small>{draft ? 'Belum diterbitkan' : 'Kuitansi'}</small></div></header>
    {r.void && <span className="stamp">BATAL</span>}
    <p className="total">{rp(r.total)}</p><p className="says">{terbilang(r.total)}</p>
    <p style={{ marginTop: 12 }}>Dari <b>{r.name}</b>, rumah {r.houseNo}</p>
    {months.map((m) => <div key={m}><h3>{periodName(m)}</h3>{r.items.filter((x) => x.p === m).map((x) => <div className="item" key={x.bill}><span>{x.due}<span className="ket">{[x.left > 0 && `cicilan, sisa ${rp(x.left)}`, x.note].filter(Boolean).join(' · ')}</span></span><span>{rp(x.amount)}</span></div>)}</div>)}
    <div className="sum"><span>Jumlah</span><span className="num">{rp(r.total)}</span></div>
    {!draft && <p className="ket" style={{ marginTop: 12 }}>Diterima {tanggalPanjang(r.on)} oleh {r.by}{r.at !== r.on ? `, dicatat ${dateText(r.at!)}` : ''}.{r.late ? ` Terlambat dicatat: ${r.late}.` : ''}</p>}
    {r.void && <p className="ket">Dibatalkan {dateText(r.void.at)} oleh {r.void.by}: {r.void.reason}</p>}
    {r.dates?.map((d) => <p className="ket" key={d.at + d.from}>Tanggal diubah dari {dateText(d.from)}: {d.reason}</p>)}
  </article>;
}
function SlipActions({ r }: { r: Receipt }) {
  return <div className="row"><Btn size="sm" icon="download" onClick={() => { unduhKuitansi(r); toast(`Kuitansi ${noText(r.no)} diunduh.`); }}>Unduh PDF</Btn><Btn size="sm" icon="print" onClick={() => print()}>Cetak</Btn><Btn size="sm" icon="copy" onClick={async () => { const m = await salinKuitansi(r); if (m) toast(m); }}>Salin teks</Btn></div>;
}

/* ── Pembayaran ── */
const Steps = ({ n }: { n: number }) => <ol className="steps" aria-label="Langkah">{['Jumlah', 'Periksa', 'Kuitansi'].map((t, i) => <li key={t} data-done={i <= n ? '' : undefined} aria-current={i === n ? 'step' : undefined}>{t}</li>)}</ol>;
function neighbours(h: House): [House | null | undefined, House | undefined] {
  const l = queue().map((x) => x.h), i = l.findIndex((x) => x.id === h.id);
  return i < 0 ? [null, nextHouse(h.id)] : [l[i - 1], l[i + 1]];
}

function PaySheet({ h }: { h: House }) {
  const segar = () => (mem.fresh && L.receipt(mem.fresh).h === h.id ? mem.fresh : null);
  const [step, setStep] = useState('isi'), [no, setNo] = useState<number | null>(segar), fresh = segar();
  const pay = payOf(h), st = houseStatus(h, pay.s), [prev, next] = neighbours(h), after = nextHouse(h.id), sending = mem.sending === h.id;
  // Kuitansi bisa muncul saat lembar terbuka, misalnya setelah pembayaran yang belum pasti diperiksa.
  useEffect(() => { if (fresh) { mem.fresh = null; if (fresh !== no) { setNo(fresh); setStep('isi'); } } }, [fresh, no]);
  useEffect(() => () => { mem.note = null; mem.was = null; }, []);
  const at = no ? 2 : step === 'periksa' ? 1 : 0;
  const issued = (r: Receipt) => { mem.fresh = null; setNo(r.no); setStep('isi'); bump(); };
  return <Modal kind="sheet" label={`Pembayaran rumah ${h.no}`} locked={sending} onClose={() => go('#/tagihan')}>{(close) => <>
    <Head lead={<Plate no={h.no} lg />} title={h.name} sub={h.phone} onClose={close}>
      {at === 0 && <><Btn kind="ghost" size="sm" icon="left" label="Rumah sebelumnya di daftar" disabled={!prev} onClick={() => go(`#/tagihan/${prev!.id}`)} /><Btn kind="ghost" size="sm" icon="right" label="Rumah berikutnya di daftar" disabled={!next} onClick={() => go(`#/tagihan/${next!.id}`)} /></>}
    </Head>
    <Steps n={at} />
    {no ? <Issued r={L.receipt(no)} h={h} next={after && after.id !== h.id ? after : null} again={() => { setNo(null); setStep('isi'); }} close={close} />
    : step === 'periksa' ? <Review pay={pay} onBack={() => setStep('isi')} onDone={issued} />
    : st.kind === 'unsure' ? <div className="d-body langkah"><Note kind="bad"><b>{rp(L.wait!.total)} belum pasti tercatat.</b> Jangan terima uang lagi. Tagihan rumah ini terkunci sampai diperiksa.</Note><Btn kind="primary" size="lg" onClick={() => { const r = settle(); if (r) issued(r); }}>Periksa sekarang</Btn></div>
    : <Entry h={h} pay={pay} onNext={() => setStep('periksa')} />}
  </>}</Modal>;
}

function Entry({ h, pay, onNext, autoFocus = true }: { h: House; pay: Pay; onNext: () => void; autoFocus?: boolean }) {
  const { s, d } = pay, w = L.wait;
  const changed = Object.keys(mem.was || {}).map((k) => L.bills.find((b) => b.id === k)!).filter((b) => b.h === h.id && pay.was(b) !== null);
  const note = w ? <Note kind="bad"><b>Rumah {L.house(w.h).no}, {rp(w.total)}: belum pasti tercatat.</b> Rumah {h.no} menunggu sampai rumah {L.house(w.h).no} diperiksa.</Note>
    : changed.length ? <Note kind="bad"><b>Tagihan berubah.</b> {changed.map((b) => `${b.due} ${periodShort(b.p)} dari ${rp(pay.was(b)!)} menjadi ${rp(L.left(b))}`).join(', ')}. Uang yang diterima tetap {rp(pay.total)}.</Note>
    : mem.note?.h === h.id ? <Note kind="warn">{mem.note.text}</Note> : null;
  const empty = s.open.find((b) => b.amount === null);
  const slips = [...L.receipts].reverse().filter((x) => x.h === h.id).slice(0, 3);
  const history = slips.length > 0 && <section className="card"><header><h2>Kuitansi rumah ini</h2></header><ul className="list">{slips.map((x) => <li key={x.no}><a className="baris-link" href={`#/kuitansi/${x.no}`}><span className="t"><span className="mono">{noText(x.no)}</span><small>{dateShort(x.on)}{x.void ? ' · dibatalkan' : ''}</small></span><b>{rp(x.total)}</b></a></li>)}</ul></section>;
  if (!pay.able.length) return <div className="d-body langkah">{note}<Empty icon={s.meter ? 'drop' : 'check'} title={s.kind === 'paid' ? 'Sudah lunas' : s.meter ? 'Menunggu meter' : 'Tidak ada tagihan'} action={empty && <Btn href={`#/meter/${empty.id}`}>Isi meter {periodName(empty.p)}</Btn>}>{s.kind === 'paid' ? `Semua tagihan sampai ${periodName(L.period)} sudah dibayar.` : s.meter ? 'Tagihan air belum bisa dihitung.' : 'Tidak ada yang perlu dibayar rumah ini.'}</Empty>{history}</div>;
  const cash = d.cash ?? (pay.total ? num(pay.total) : ''), typed = parseRupiah(cash), broken = Boolean(d.cash && Number.isNaN(typed)), over = d.cash && !broken ? Math.max(0, typed - pay.total) : 0, none = !pay.total && !broken && !over;
  const write = (t: string) => { d.manual = false; d.cash = t; const n = parseRupiah(t); pay.allocate(Number.isNaN(n) ? 0 : n); };
  const touch = (f: () => void) => { d.manual = true; delete d.cash; f(); };
  const left = Math.max(0, s.due - pay.chosen.filter((b) => !L.isAhead(b) && !pay.problem(b)).reduce((a, b) => a + pay.value(b), 0));
  const skipped = d.manual && pay.chosen.some((b) => pay.able.some((x) => x.p < b.p && !pay.chosen.includes(x)));
  const quick: [string, number][] = [['Semua', s.due], ...(s.lateDue && s.lateDue < s.due ? [['Tunggakan saja', s.lateDue] as [string, number]] : [])];
  const msg = broken ? 'Tulis seperti 200.000. Titik untuk ribuan.' : over ? `Lebih ${rp(over)}. Kembalikan, atau kurangi jumlahnya.` : none ? 'Isi jumlah uang, atau centang tagihannya.' : skipped ? 'Sesuai centang. Ada tagihan lebih lama belum ikut dibayar.' : d.manual ? 'Sesuai tagihan yang dicentang.' : 'Dibagikan ke tagihan tertua dahulu.';
  const rows = [...s.open, ...pay.able.filter((b) => L.isAhead(b))];
  return <form className="d-wrap" noValidate onSubmit={(e) => { e.preventDefault(); if (pay.ready && !over && !broken && !w) onNext(); else document.getElementById('uang')?.focus(); }}>
    <div className="d-body langkah">{note}
      <div className="field"><label htmlFor="uang">Uang diterima</label><div className="money" data-bad={broken || over ? '' : undefined}><span aria-hidden="true">Rp</span><input id="uang" autoFocus={autoFocus} inputMode="numeric" autoComplete="off" value={cash} disabled={!!w} aria-invalid={!!(broken || over)} aria-describedby="uang-msg" onInput={(e) => write(e.currentTarget.value)} onBlur={() => { if (d.cash && !Number.isNaN(typed)) { d.cash = num(typed); bump(); } }} /></div>
        <p id="uang-msg" className={broken || over ? 'err' : 'hint'} role="status">{msg}</p>
        {!w && <div className="chips">{quick.map(([t, n]) => <button type="button" className="chip" key={t} aria-pressed={!over && pay.total === n} onClick={() => write(num(n))}>{t}<b>{rp(n)}</b></button>)}</div>}</div>
      {pay.periods.map((p) => <fieldset className="bulan" key={p}><legend>{periodName(p)}{L.isLate({ p }) ? <Pill kind="late">Tunggakan</Pill> : L.isAhead({ p }) && <Pill>Bulan depan</Pill>}</legend>
        {rows.filter((b) => b.p === p).map((b) => { const meter = b.amount === null, on = !meter && pay.picked(b), v = on ? pay.value(b) || 0 : 0, part = on && v < L.left(b);
          return <label className="tagih" key={b.id}><input type="checkbox" className="check" checked={on} disabled={meter} onChange={() => touch(() => pay.toggle(b))} />
            <span className="t">{b.due}<small>{meter ? 'Meter belum diisi' : [billNote(b), b.paid && `sudah dibayar ${rp(b.paid)}`].filter(Boolean).join(' · ')}</small></span>
            <span className="v">{meter ? '–' : on ? rp(v) : <span className="muted">{rp(L.left(b))}</span>}{part && <small>dari {rp(L.left(b))}</small>}</span>
            {part && <span className="isi-bar" aria-hidden="true"><i style={{ width: `${(v / L.left(b)) * 100}%` }}></i></span>}</label>; })}</fieldset>)}
      {empty && <p><a className="link" href={`#/meter/${empty.id}`}>Isi meter {periodName(empty.p)}</a></p>}{history}</div>
    <div className="d-foot">
      <div className="pair"><span className="muted">Sisa setelah dibayar</span><span className="num">{rp(left)}</span></div>
      <div className="pair"><span>Dibayar sekarang</span><b>{rp(pay.total)}</b></div>
      <div className="acts"><button type="submit" className="btn primary lg" disabled={!pay.ready || over > 0 || !!broken || !!w}>Periksa kuitansi</button></div></div></form>;
}

function Review({ pay, onBack, onDone }: { pay: Pay; onBack: () => void; onDone: (r: Receipt) => void }) {
  const x = useSend(pay, onDone), { phase, snap } = x, err = phase === 'unsure' ? UNSURE : x.err, born = useRef(Date.now()), late = pay.shut;
  const [rest] = useState(() => ({ n: pay.rest.reduce((a, r) => a + (r.left || 0), 0), t: restText(pay.rest) }));
  const needReason = late && phase === 'ready' && err;
  useEffect(() => { if (needReason) document.getElementById('telat')?.focus(); }, [needReason]);
  return <><div className="d-body langkah">
      {err && !needReason && <Note kind="bad">{err}</Note>}
      {pay.warn.map((w) => <Note kind="warn" key={w}>{w}</Note>)}
      <div className="sunk"><Paper draft r={{ ...snap, items: snap.items }} /></div>
      {rest.t.length > 0 && <p className="muted">Setelah ini masih terutang {rest.n ? <><b className="num">{rp(rest.n)}</b>: </> : ''}{brief(rest.t)}.</p>}
    </div>
    <div className="d-foot">
      <div className="field"><span className="label" aria-hidden="true">Tanggal uang diterima</span><PilihTanggal cls="input" on={pay.d.on} kunci={phase !== 'ready'} onUbah={(v) => { x.clearErr(); pay.setOn(v); }} /></div>
      {late && <Field id="telat" label={`Buku ${periodName(monthOf(pay.d.on))} sudah ditutup. Mengapa terlambat dicatat?`} error={needReason ? err : ''} hint="Uang ini dibukukan di bulan berjalan."><textarea className="input" id="telat" value={pay.d.late} disabled={phase !== 'ready'} aria-invalid={!!needReason} onInput={(e) => { x.clearErr(); pay.setLate(e.currentTarget.value); }} /></Field>}
      <div className="acts">{phase === 'unsure' ? <Btn kind="primary" size="lg" onClick={() => { const r = settle(); if (r) onDone(r); else onBack(); }}>Periksa sekarang</Btn>
        : phase === 'refused' ? <Btn kind="primary" size="lg" onClick={onBack}>Periksa lagi tagihannya</Btn>
        : <><Btn size="lg" disabled={phase === 'sending'} onClick={() => { if (Date.now() - born.current > 450) onBack(); }}>Ubah</Btn><Btn kind="primary" size="lg" disabled={!x.armed || phase !== 'ready'} aria-busy={phase === 'sending'} onClick={x.send}>{phase === 'sending' ? 'Mencatat…' : `Terima ${rp(snap.total)}`}</Btn></>}</div></div></>;
}

function Issued({ r, h, next, again, close }: { r: Receipt; h: House; next: House | null; again: () => void; close: CloseFn }) {
  const armed = useArmed(), rest = owed(h), due = L.state(h).due;
  return <><div className="d-body langkah">
      <div className="done" role="status"><span className="tick"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg></span><div><h2>{rp(r.total)} tercatat</h2><p className="muted">Kuitansi {noText(r.no)} untuk rumah {r.houseNo}</p></div></div>
      <div className="sunk"><Paper r={r} /></div><SlipActions r={r} />
      <p className="muted">{rest.length ? <>Rumah {h.no} masih terutang {due ? <><b className="num">{rp(due)}</b>: </> : ''}{brief(rest)}.</> : `Rumah ${h.no} sekarang lunas.`}</p></div>
    <div className="d-foot"><div className="acts">{rest.length > 0 ? <Btn size="lg" onClick={again}>Bayar lagi</Btn> : <Btn size="lg" onClick={() => close()}>Selesai</Btn>}
      {next && <Btn kind="primary" size="lg" aria-disabled={!armed} onClick={() => { if (armed) go(`#/tagihan/${next.id}`); }}>Lanjut ke rumah {next.no}</Btn>}</div></div></>;
}

/* ── Kuitansi ── */
function VoidDialog({ r, onClose }: { r: Receipt; onClose: () => void }) {
  const [why, setWhy] = useState(''), [err, setErr] = useState(''), armed = useArmed();
  return <Modal label={`Batalkan kuitansi ${noText(r.no)}`} onClose={onClose}>{(close) => <form className="d-wrap" noValidate onSubmit={(e) => { e.preventDefault(); if (!armed) return; try { L.void(r.no, why); delete mem.draft[r.h]; bump(); close(); toast(`Kuitansi ${noText(r.no)} dibatalkan.`); } catch (x) { setErr((x as Error).message); document.getElementById('alasan')?.focus(); } }}>
    <Head title={`Batalkan kuitansi ${noText(r.no)}?`} onClose={close} />
    <div className="d-body"><p>{rp(r.total)} dari rumah {r.houseNo} akan dihitung belum dibayar lagi. Kuitansi tetap tersimpan sebagai batal, dan nomornya tidak dipakai ulang.</p>
      {L.isClosed(r.booked) && <Note kind="warn">Buku {periodName(r.booked)} sudah ditutup. Koreksinya tercatat di {periodName(monthOf(TODAY))}.</Note>}
      <Field id="alasan" label="Alasan pembatalan" error={err} hint="Minimal 5 huruf. Tercatat bersama nama Anda."><textarea className="input" id="alasan" autoFocus value={why} aria-invalid={!!err} onInput={(e) => { setWhy(e.currentTarget.value); setErr(''); }} /></Field></div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>Jangan batalkan</Btn><button type="submit" className="btn danger solid" disabled={!armed}>Batalkan kuitansi</button></div></div></form>}</Modal>;
}
function DateDialog({ r, onClose }: { r: Receipt; onClose: () => void }) {
  const [on, setOn] = useState(r.on), [why, setWhy] = useState(''), [err, setErr] = useState('');
  return <Modal label="Ubah tanggal terima" onClose={onClose}>{(close) => <form className="d-wrap" noValidate onSubmit={(e) => { e.preventDefault(); try { L.redate(r.no, on, why); bump(); close(); toast('Tanggal terima diubah.'); } catch (x) { setErr((x as Error).message); } }}>
    <Head title="Ubah tanggal terima" sub={`Kuitansi ${noText(r.no)}`} onClose={close} />
    <div className="d-body"><PilihTanggal cls="input" id="ubah" on={on} onUbah={(v) => { setOn(v); setErr(''); }} /><Field id="sebab" label="Alasan perubahan" error={err}><textarea className="input" id="sebab" value={why} aria-invalid={!!err} onInput={(e) => { setWhy(e.currentTarget.value); setErr(''); }} /></Field></div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>Batal</Btn><button type="submit" className="btn primary">Simpan tanggal</button></div></div></form>}</Modal>;
}
function ReceiptSheet({ r }: { r: Receipt }) {
  const [dlg, setDlg] = useState<'void' | 'date' | null>(null), h = L.house(r.h), rest = owed(h), stuck = Boolean(L.isClosed(r.booked) || r.late);
  return <><Modal kind="sheet" label={`Kuitansi ${noText(r.no)}`} onClose={() => go('#/kuitansi')}>{(close) => <><Head title={`Kuitansi ${noText(r.no)}`} sub={`${r.name} · rumah ${r.houseNo}`} onClose={close}><Pill kind={r.void ? 'void' : 'paid'}>{r.void ? 'Dibatalkan' : 'Berlaku'}</Pill></Head>
    <div className="d-body">
      {r.void && <Note kind="warn">{rest.length ? <>Rumah {r.houseNo} kini terutang: {brief(rest)}.</> : `Rumah ${r.houseNo} tidak punya tagihan terbuka.`} {rest.length > 0 && <a className="link" href={`#/tagihan/${r.h}`}>Terima pembayaran</a>}</Note>}
      <div className="sunk"><Paper r={r} /></div><SlipActions r={r} /></div>
    {!r.void && <div className="d-foot">{stuck && <p className="hint">Buku {periodName(r.booked)} sudah ditutup, jadi tanggalnya terkunci.</p>}<div className="acts"><Btn disabled={stuck} onClick={() => setDlg('date')}>Ubah tanggal</Btn><span className="grow"></span><Btn kind="danger" onClick={() => setDlg('void')}>Batalkan kuitansi</Btn></div></div>}</>}</Modal>
    {dlg === 'void' && <VoidDialog r={r} onClose={() => setDlg(null)} />}{dlg === 'date' && <DateDialog r={r} onClose={() => setDlg(null)} />}</>;
}
function Kuitansi({ arg }: { arg: string | null }) {
  const F: [string, string, (r: Receipt) => boolean][] = [['all', 'Semua', () => true], ['ok', 'Berlaku', (r) => !r.void], ['void', 'Dibatalkan', (r) => !!r.void]];
  const [max, setMax] = useState(40), q = mem.rq.trim(), all = [...L.receipts].reverse(), l = all.filter((r) => (q ? hitSlip(r, q) : (F.find((f) => f[0] === mem.rf) || F[0])[2](r))), one = arg ? L.receipt(+arg) : null;
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Kuitansi</h1><p>{plural(all.length, 'kuitansi')}, nomor berlanjut dan tidak pernah dipakai ulang</p></div></div>
    <section className="card" aria-label="Daftar kuitansi"><div className="tools"><Seg label="Saring kuitansi" value={q ? null : mem.rf} options={F.map(([k, n, f]) => [k, n, all.filter(f).length] as SegOption)} onPick={(k) => { mem.rf = k; mem.rq = ''; setMax(40); bump(); }} />
      <label className="search"><span className="sr">Cari kuitansi</span><Icon n="search" /><input className="input" type="search" autoComplete="off" placeholder="Cari nomor, rumah, nama" value={mem.rq} onInput={(e) => { mem.rq = e.currentTarget.value; setMax(40); bump(); }} /></label></div>
      {l.length ? <><div className="tabel-wrap" role="region" aria-label="Tabel kuitansi" tabIndex={0}><table className="tabel"><thead><tr><th scope="col">Nomor</th><th scope="col">Diterima dari</th><th scope="col">Tanggal</th><th scope="col">Untuk</th><th scope="col">Status</th><th scope="col" className="r">Jumlah</th></tr></thead><tbody>{l.slice(0, max).map((r) => <tr key={r.no} data-go aria-selected={arg === String(r.no)} onClick={(e) => { if (!(e.target as Element).closest('a')) go(`#/kuitansi/${r.no}`); }}>
        <td className="m-lead"><a className="mono link" href={`#/kuitansi/${r.no}`}>{noText(r.no)}</a></td><td className="m-main"><span className="nama">{r.name}</span><span className="kecil">Rumah {r.houseNo}<span className="sm-only">{dateShort(r.on)}{r.void ? ' · dibatalkan' : ''}</span></span></td><td>{dateText(r.on)}</td><td className="muted">{[...new Set(r.items.map((x) => periodShort(x.p)))].join(', ')}</td><td><Pill kind={r.void ? 'void' : 'paid'}>{r.void ? 'Dibatalkan' : 'Berlaku'}</Pill></td><td className="r m-end">{r.void ? <s>{rp(r.total)}</s> : <b>{rp(r.total)}</b>}</td></tr>)}</tbody></table></div>
        <p className="foot" role="status">{Math.min(max, l.length)} dari {plural(l.length, 'kuitansi')} {l.length > max && <button type="button" className="link" onClick={() => setMax(max + 40)}>Tampilkan 40 lagi</button>}</p></>
      : <Empty icon="receipt" title={all.length ? 'Tidak ada kuitansi yang cocok' : 'Belum ada kuitansi'} action={all.length ? <Btn onClick={() => { mem.rq = ''; mem.rf = 'all'; bump(); }}>Tampilkan semua</Btn> : <Btn href="#/tagihan">Buka tagihan</Btn>}>{all.length ? 'Periksa nomor atau nama.' : 'Kuitansi terbit setiap kali pembayaran dicatat.'}</Empty>}</section>
    {one && <ReceiptSheet key={one.no} r={one} />}</>;
}

/* ── Meter air ── */
function MeterRow({ b, focus, onSaved }: { b: Bill; focus?: boolean; onSaved: (id: string) => void }) {
  const h = L.house(b.h), prev = L.prevMeter(b), k = (mem.drafts[b.id] ??= {}), d: Record<'open' | 'close', string> = { open: k.open ?? (b.open === null ? '' : String(b.open)), close: k.close ?? '' };
  const [err, setErr] = useState(''), [ask, setAsk] = useState<string | null>(null), o = parseMeter(d.open), c = parseMeter(d.close), ok = Number.isInteger(o) && Number.isInteger(c) && c >= o;
  const notes = ok && c - o <= 1000 ? L.meterNotes(b, o, c) : [], sure = ask === `${o}:${c}` && notes.length > 0;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr('');
    if (d.open === '' || d.close === '') { setErr('Isi angka awal dan angka akhir.'); return; }
    if (notes.length && !sure) { setAsk(`${o}:${c}`); return; }
    try { const x = L.saveMeter(b.id, o, c); delete mem.drafts[b.id]; delete mem.draft[b.h]; onSaved(b.id); bump(); toast(`Rumah ${h.no}: ${num(c - o)} ${b.unit}, ${rp(x.amount ?? 0)}.`, [`#/meter/${b.id}`, 'Betulkan']); }
    catch (ex) { setErr((ex as Error).message); }
  };
  const field = (key: 'open' | 'close', label: string) => <div><label className="sr" htmlFor={`m-${key}-${b.id}`}>{label}, rumah {h.no}</label><input className="input num" id={`m-${key}-${b.id}`} data-meter={key} inputMode="numeric" autoComplete="off" placeholder={label} value={d[key]} aria-invalid={!!err} onInput={(e) => { k[key] = e.currentTarget.value; setErr(''); setAsk(null); bump(); }} /></div>;
  return <form className="meter-row" noValidate data-row={b.id} data-focus={focus ? '' : undefined} onSubmit={submit} onKeyDown={(e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); }}>
    <div className="who"><Plate no={h.no} /><div><span>{h.name}</span><small>{periodName(b.p)}{prev && prev.close !== null ? ` · bulan lalu ${num(prev.close - (prev.open ?? 0))} ${b.unit}` : ''}</small></div></div>
    {b.open === null ? field('open', 'Angka awal') : <div><span className="num">{num(b.open)}</span><small>angka awal</small></div>}
    {field('close', 'Angka akhir')}
    <div aria-live="polite">{ok ? <><b className="num">{num(c - o)} {b.unit}</b><small>{rp((c - o) * b.rate)}</small></> : d.close && Number.isInteger(c) && c < o ? <span className="err">Lebih kecil dari awal</span> : <span className="muted">–</span>}</div>
    <button type="submit" className={cx('btn', sure ? 'danger' : 'primary')}>{sure ? 'Ya, simpan' : 'Simpan'}</button>
    {err && <div className="note bad" role="alert"><Icon n="alert" /><div>{err}</div></div>}
    {sure && <div className="note warn" role="alert"><Icon n="alert" /><div>{notes.join(' ')} Periksa angkanya, lalu tekan sekali lagi bila benar.</div></div>}
  </form>;
}
function FixDialog({ b, onClose }: { b: Bill; onClose: () => void }) {
  const h = L.house(b.h), [v, setV] = useState<{ open: string; close: string; why: string }>({ open: String(b.open), close: String(b.close), why: '' }), [err, setErr] = useState(''), locked = b.paid > 0;
  const input = (k: 'open' | 'close', label: string) => <Field id={`f-${k}`} label={label}><input className="input num" id={`f-${k}`} inputMode="numeric" value={v[k]} onInput={(e) => { setV({ ...v, [k]: e.currentTarget.value }); setErr(''); }} /></Field>;
  return <Modal label={`Meter rumah ${h.no}`} onClose={onClose}>{(close) => <form className="d-wrap" noValidate onSubmit={(e) => { e.preventDefault(); try { const x = L.fixMeter(b.id, parseMeter(v.open), parseMeter(v.close), v.why); delete mem.draft[b.h]; bump(); close(); toast(`Meter rumah ${h.no} diubah, ${rp(x.amount ?? 0)}.`); } catch (ex) { setErr((ex as Error).message); } }}>
    <Head title={locked ? `Meter rumah ${h.no}` : `Betulkan meter rumah ${h.no}`} sub={`${h.name} · ${periodName(b.p)}`} onClose={close} />
    <div className="d-body">{locked ? <><p className="num"><b>{billNote(b)}</b> = {rp(b.amount ?? 0)}</p><Note kind="warn"><b>Terkunci karena sudah dibayar.</b> Batalkan kuitansinya dahulu: {L.receiptsOf(b).map((r) => <React.Fragment key={r.no}><a className="link" href={`#/kuitansi/${r.no}`}>{noText(r.no)}</a>{' '}</React.Fragment>)}</Note></>
      : <>{input('open', 'Angka awal')}{input('close', 'Angka akhir')}<Field id="f-why" label="Alasan perubahan" error={err}><textarea className="input" id="f-why" value={v.why} aria-invalid={!!err} onInput={(e) => { setV({ ...v, why: e.currentTarget.value }); setErr(''); }} /></Field></>}
      {b.log?.map((x, i) => <p className="hint" key={i}>Sebelumnya {num(x.open ?? 0)} → {num(x.close ?? 0)} ({rp(x.amount ?? 0)}), diubah {dateText(x.at)}: {x.reason}</p>)}</div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>{locked ? 'Tutup' : 'Batal'}</Btn>{!locked && <button type="submit" className="btn primary">Simpan perubahan</button>}</div></div></form>}</Modal>;
}
function Meter({ arg }: { arg: string | null }) {
  const [tab, setTab] = useState('todo'), [q, setQ] = useState(''), month = L.period, unread = L.unread(), water = L.bills.filter((b) => b.unit && b.p === month), filled = water.filter((b) => b.close !== null);
  const target = arg ? L.bills.find((b) => b.id === arg) : undefined, fix = target && target.close !== null ? target : null;
  const found = (b: Bill) => { const h = L.house(b.h); return !q.trim() || hit(h, q); };
  const todo = unread.filter(found), done = filled.filter(found);
  useEffect(() => { if (target && target.close === null) { setTab('todo'); setQ(''); setTimeout(() => { const el = document.querySelector<HTMLElement>(`[data-row="${arg}"] [data-meter]`); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); }, 30); } }, [arg, target]);
  // Setelah tersimpan, fokus pindah ke baris berikutnya supaya bisa terus mengetik.
  const next = (id: string) => { const i = todo.findIndex((b) => b.id === id), n = todo[i + 1] || todo[i - 1]; if (n) setTimeout(() => document.querySelector<HTMLElement>(`[data-row="${n.id}"] [data-meter]`)?.focus(), 30); };
  if (!water.length) return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Meter air</h1></div></div><section className="card"><Empty icon="drop" title="Belum ada meter" action={<Btn href="#/pengaturan">Atur iuran</Btn>}>Meter muncul setelah tagihan air dibuat.</Empty></section></>;
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Meter air</h1><p>{periodName(month)} · {filled.length} dari {water.length} rumah terisi</p></div></div>
    <Bar v={filled.length} of={water.length} label={`${filled.length} dari ${water.length} meter terisi`} />
    <section className="card" aria-label="Pencatatan meter"><div className="tools"><Seg label="Saring meter" value={tab} options={[['todo', 'Belum diisi', unread.length], ['done', 'Sudah diisi', filled.length]] as SegOption[]} onPick={setTab} />
      <label className="search"><span className="sr">Cari rumah</span><Icon n="search" /><input className="input" type="search" autoComplete="off" placeholder="Cari rumah atau nama" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label></div>
      {tab === 'todo' ? (todo.length ? <><div>{todo.map((b) => <MeterRow key={b.id} b={b} focus={b.id === arg} onSaved={next} />)}</div><p className="foot">Ketik angka akhir, lalu tekan Enter. Fokus pindah ke rumah berikutnya.</p></> : <Empty icon="check" title={q ? 'Tidak ada yang cocok' : 'Semua meter terisi'} action={<Btn href="#/tagihan">Lanjut ke tagihan</Btn>}>{q ? 'Periksa nomor rumah.' : 'Tagihan air bulan ini sudah bisa dibayar.'}</Empty>)
      : done.length ? <div className="tabel-wrap" role="region" aria-label="Tabel meter" tabIndex={0}><table className="tabel"><thead><tr><th scope="col">Rumah</th><th scope="col">Kepala keluarga</th><th scope="col" className="r">Awal</th><th scope="col" className="r">Akhir</th><th scope="col" className="r">Pemakaian</th><th scope="col" className="r">Tagihan</th><th scope="col"><span className="sr">Tindakan</span></th></tr></thead><tbody>{done.map((b) => { const h = L.house(b.h); return <tr key={b.id} data-go onClick={() => go(`#/meter/${b.id}`)}><td className="m-lead"><Plate no={h.no} /></td><td className="m-main"><span className="nama">{h.name}</span><span className="kecil sm-only">{billNote(b)}</span></td><td className="r">{num(b.open ?? 0)}</td><td className="r">{num(b.close ?? 0)}</td><td className="r">{num((b.close ?? 0) - (b.open ?? 0))} {b.unit}</td><td className="r m-end"><b>{rp(b.amount ?? 0)}</b></td><td className="right"><a className="btn sm ghost" href={`#/meter/${b.id}`} onClick={(e) => e.stopPropagation()}>{b.paid ? <><Icon n="lock" />Terkunci</> : 'Betulkan'}</a></td></tr>; })}</tbody></table></div>
      : <Empty icon="drop" title="Belum ada yang diisi">Meter yang tersimpan muncul di sini.</Empty>}</section>
    {fix && <FixDialog key={fix.id} b={fix} onClose={() => go('#/meter')} />}</>;
}

/* ── Laporan & Tutup Buku ── */
function CloseDialog({ p, onClose }: { p: string; onClose: () => void }) {
  const [err, setErr] = useState(''), [seen, setSeen] = useState(false), armed = useArmed(), x = L.cash(p), left = L.totals(p).left;
  return <Modal label={`Tutup buku ${periodName(p)}`} onClose={onClose}>{(close) => <><Head title={`Tutup buku ${periodName(p)}?`} onClose={close} /><div className="d-body">
      <dl className="stats"><Stat label="Uang masuk" value={rp(x.total)} /><Stat label="Kuitansi" value={x.n} /></dl>
      {left > 0 && <p className="muted">Tagihan {periodName(p)} yang belum dibayar, {rp(left)}, tetap bisa ditagih sesudahnya.</p>}
      <Note kind="warn">Buku yang sudah ditutup <b>tidak bisa dibuka lagi</b>. Koreksi sesudahnya tercatat di bulan berjalan.</Note>
      <label className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><input type="checkbox" className="check" checked={seen} onChange={(e) => setSeen(e.target.checked)} /><span>Saya sudah mencocokkan uang dengan jumlah di atas.</span></label>
      {err && <Note kind="bad">{err}</Note>}</div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>Belum</Btn><Btn kind="primary" disabled={!seen || !armed} onClick={() => { try { L.closeBook(p); bump(); close(); toast(`Buku ${periodName(p)} ditutup.`); } catch (e) { setErr((e as Error).message); } }}>Tutup buku</Btn></div></div></>}</Modal>;
}
function Laporan({ arg }: { arg: string | null }) {
  const now = monthOf(TODAY), months = [...new Set([...L.periods.filter((m) => m <= now), ...L.receipts.map((r) => r.booked), now])].sort();
  const m: string = mem.lm && months.includes(mem.lm) ? mem.lm : arg === 'tutup' && L.closable ? L.closable : now, [dlg, setDlg] = useState(false);
  useEffect(() => { if (arg === 'tutup') { mem.lm = null; if (L.closable) setDlg(true); bump(); } }, [arg]);
  if (!L.periods.length) return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Laporan</h1></div></div><EmptyStart /></>;
  const x = L.cash(m), t = L.periods.includes(m) ? L.totals(m) : null, closed = L.closes.find((c) => c.p === m), arr = L.arrears().sort((a, b) => b.s.lateDue - a.s.lateDue);
  const days: ChartDatum[] = x.days.map((d) => ({ k: d.at, t: String(+d.at.slice(8)), full: `${dateText(d.at)}, ${d.n} kuitansi`, v: d.total }));
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Laporan</h1><p>{periodName(m)} · {closed ? `ditutup ${dateText(closed.at)}` : 'belum ditutup'}</p></div>
      <div className="row"><Menu label="Pilih bulan laporan" trigger={<><Icon n="calendar" />{periodName(m)}<Icon n="down" /></>} items={[...months].reverse().map((v) => ({ label: periodName(v), tail: L.isClosed(v) ? 'ditutup' : v === now ? 'berjalan' : 'terbuka', run: () => { mem.lm = v; bump(); } }))} /></div></div>
    <dl className="stats"><Stat label="Uang masuk" value={rp(x.total)} sub="menurut bulan pembukuan" /><Stat label="Kuitansi berlaku" value={x.n} /><Stat label="Dibatalkan" value={x.voided} /><Stat label="Koreksi bulan lalu" value={rp(x.fix ? -x.fix : 0)} /></dl>
    <section className="card" aria-labelledby="h-tutup"><header><div><h2 id="h-tutup">Tutup buku</h2><p>{closed ? `Ditutup ${closed.by} pada ${dateText(closed.at)}: ${rp(closed.total)}, ${closed.n} kuitansi.` : m === now ? 'Bulan berjalan baru bisa ditutup setelah bulannya lewat.' : m === L.closable ? 'Siap ditutup. Cocokkan dulu uang dengan angka di atas.' : L.closable ? `Tutup ${periodName(L.closable)} dahulu.` : 'Belum bisa ditutup.'}</p></div>
      {closed ? <Pill kind="paid">Sudah ditutup</Pill> : m === L.closable ? <Btn kind="primary" icon="lock" onClick={() => setDlg(true)}>Tutup buku {periodName(m)}</Btn> : L.closable ? <Btn onClick={() => { mem.lm = L.closable; bump(); }}>Buka {periodName(L.closable)}</Btn> : <Pill>Terbuka</Pill>}</header></section>
    <div className="cols"><div className="stack">
        <section className="card" aria-labelledby="h-hari"><header><h2 id="h-hari">Uang masuk per tanggal terima</h2></header><div className="isi">{days.length ? <BarChart data={days} label={`Uang masuk per tanggal, ${periodName(m)}`} /> : <Empty icon="chart" title="Belum ada uang masuk">Pembayaran bulan ini akan muncul di sini.</Empty>}</div></section>
        {t && <section className="card" aria-labelledby="h-iuran"><header><div><h2 id="h-iuran">Tagihan {periodName(m)} per iuran</h2><p>Dihitung dari tagihan bulan itu, kapan pun dibayar.</p></div></header><div className="tabel-wrap" role="region" aria-label="Tabel tagihan per iuran" tabIndex={0}><table className="tabel"><thead><tr><th scope="col">Iuran</th><th scope="col" className="r">Ditagih</th><th scope="col" className="r">Diterima</th><th scope="col" className="r">Belum</th></tr></thead><tbody>{t.dues.map((d) => <tr key={d.id}><td className="m-main"><span className="nama">{d.name}</span><span className="kecil">{d.n} dari {d.of} lunas</span></td><td className="r">{rp(d.billed)}</td><td className="r">{rp(d.got)}</td><td className="r m-end"><b>{rp(d.left)}</b></td></tr>)}<tr><td className="m-main"><b>Jumlah</b></td><td className="r">{rp(t.billed)}</td><td className="r">{rp(t.got)}</td><td className="r m-end"><b>{rp(t.left)}</b></td></tr></tbody></table></div></section>}
      </div>
      <section className="card" aria-labelledby="h-tunggak"><header><div><h2 id="h-tunggak">Tunggakan saat ini</h2><p>{arr.length ? `${arr.length} rumah, ${rp(arr.reduce((s, a) => s + a.s.lateDue, 0))}` : 'Tidak ada tunggakan'}</p></div></header>{arr.length ? <ul className="list">{arr.map(({ h, s }) => <li key={h.id}><a className="baris-link" href={`#/tagihan/${h.id}`}><Plate no={h.no} /><span className="t"><span>{h.name}</span><small>{lateMonths(s)}{s.meter ? ' · meter belum diisi' : ''}</small></span>{s.lateDue ? <b>{rp(s.lateDue)}</b> : <span className="muted">menunggu meter</span>}</a></li>)}</ul> : <Empty icon="check" title="Semua tepat waktu">Belum ada tagihan yang lewat jatuh tempo.</Empty>}</section></div>
    {dlg && L.closable && <CloseDialog p={L.closable} onClose={() => { setDlg(false); if (arg === 'tutup') go('#/laporan'); }} />}</>;
}

/* ── Pengaturan ── */
function DueDialog({ d, onClose }: { d?: Due; onClose: () => void }) {
  const [v, setV] = useState<DueFormValues>(() => (d ? { name: d.name, rate: num(d.rate), active: d.active, unit: d.unit } : { name: '', rate: '', active: true, unit: '' })), [err, setErr] = useState<Record<string, string>>({});
  return <Modal label={d ? 'Ubah iuran' : 'Tambah iuran'} onClose={onClose}>{(close) => <form className="d-wrap" noValidate onSubmit={(e) => { e.preventDefault(); const r = L.saveDue(d?.id, v); if (r.errors) { setErr(r.errors); return; } bump(); close(); toast(d ? 'Iuran disimpan.' : 'Iuran ditambahkan.'); }}>
    <Head title={d ? 'Ubah iuran' : 'Tambah iuran'} onClose={close} />
    <div className="d-body"><Field id="i-name" label="Nama iuran" error={err.name}><input className="input" id="i-name" autoFocus value={v.name} aria-invalid={!!err.name} onInput={(e) => setV({ ...v, name: e.currentTarget.value })} /></Field>
      <Field id="i-rate" label={v.unit ? `Tarif per ${v.unit} (Rp)` : 'Tarif per bulan (Rp)'} error={err.rate} hint="Tarif baru hanya berlaku untuk tagihan yang dibuat sesudahnya."><input className="input num" id="i-rate" inputMode="numeric" value={v.rate} aria-invalid={!!err.rate} onInput={(e) => setV({ ...v, rate: e.currentTarget.value })} /></Field>
      {!d && <label className="row"><input type="checkbox" className="switch" checked={!!v.unit} onChange={(e) => setV({ ...v, unit: e.target.checked ? 'm³' : '' })} />Dihitung dari meter</label>}
      <label className="row"><input type="checkbox" className="switch" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Aktif ditagih</label></div>
    <div className="d-foot"><div className="acts"><Btn onClick={() => close()}>Batal</Btn><button type="submit" className="btn primary">Simpan</button></div></div></form>}</Modal>;
}
function Profile() {
  const [v, setV] = useState<RtProfile>({ ...L.rt }), [err, setErr] = useState('');
  const input = (k: keyof RtProfile, label: string) => <Field id={`p-${k}`} label={label}><input className="input" id={`p-${k}`} value={v[k]} onInput={(e) => { setV({ ...v, [k]: e.currentTarget.value }); setErr(''); }} /></Field>;
  return <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); if (!v.name.trim() || !v.officer.trim()) { setErr('Nama RT dan nama petugas wajib diisi.'); return; } L.rt = { name: v.name.trim(), place: v.place.trim(), officer: v.officer.trim() }; bump(); toast('Profil disimpan.'); }}>
    <header><div><h2>Profil RT</h2><p>Tercetak di setiap kuitansi baru.</p></div></header><div className="isi stack" style={{ maxWidth: 460 }}>{input('name', 'Nama RT')}{input('place', 'Lingkungan')}{input('officer', 'Nama petugas')}{err && <p className="err" role="alert">{err}</p>}<div><button type="submit" className="btn primary">Simpan profil</button></div></div></form>;
}
function Demo() {
  const [, redraw] = useState(0);
  const pick = (v: string) => { location.href = v === 'normal' ? location.pathname : `${location.pathname}?data=${v}`; };
  const faults: SegOption[] = [['', 'Normal'], ['putus', 'Jawaban hilang, uang tercatat'], ['gagal', 'Jawaban hilang, tidak tercatat'], ['bentrok', 'Tagihan berubah saat dibayar']];
  return <section className="card"><header><div><h2>Data demo</h2><p>Semua data rekaan dan hanya tersimpan di browser ini.</p></div></header><div className="isi stack">
    <div className="field"><span className="label">Kumpulan data</span><Seg label="Kumpulan data" value={L.kind} options={[['normal', '48 rumah'], ['besar', '120 rumah, angka besar'], ['kosong', 'Kosong']] as SegOption[]} onPick={pick} /></div>
    <div className="field"><span className="label">Pembayaran berikutnya</span><Seg label="Simulasi gangguan" value={trouble || ''} options={faults} onPick={(v) => { trouble = v || null; redraw((n) => n + 1); }} /><p className="hint">Untuk mencoba cara aplikasi menangani gangguan. Berlaku sekali.</p></div>
    <div><Btn kind="danger" onClick={resetDemo}>Kembalikan data awal</Btn></div></div></section>;
}
function Pengaturan({ arg }: { arg: string | null }) {
  const [dlg, setDlg] = useState<{ d?: Due } | null>(null), tab = arg || 'iuran';
  return <><div className="kepala"><div><h1 id="judul" tabIndex={-1}>Pengaturan</h1><p>Iuran, profil RT, dan data demo</p></div></div>
    <div><Seg label="Bagian pengaturan" value={tab} options={[['iuran', 'Iuran & tarif'], ['profil', 'Profil RT'], ['demo', 'Data demo']] as SegOption[]} onPick={(k) => go(`#/pengaturan/${k}`)} /></div>
    {tab === 'profil' ? <Profile /> : tab === 'demo' ? <Demo /> : <section className="card"><header><div><h2>Iuran & tarif</h2><p>Iuran nonaktif tidak ikut di tagihan bulan baru.</p></div><Btn icon="plus" size="sm" onClick={() => setDlg({})}>Tambah iuran</Btn></header>
      {L.dues.length ? <ul className="list">{L.dues.map((d) => <li className="baris-link" key={d.id}><span className="t"><span>{d.name}</span><small>{d.unit ? `Dari meter, per ${d.unit}` : 'Tetap tiap bulan'}</small></span><b>{rp(d.rate)}</b><Pill kind={d.active ? 'paid' : 'none'}>{d.active ? 'Aktif' : 'Nonaktif'}</Pill><Btn size="sm" label={`Ubah ${d.name}`} onClick={() => setDlg({ d })}>Ubah</Btn></li>)}</ul> : <Empty icon="wallet" title="Belum ada iuran">Tambahkan iuran sebelum membuat tagihan.</Empty>}</section>}
    {dlg && <DueDialog d={dlg.d} onClose={() => setDlg(null)} />}</>;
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
  return <div className="rt-preview"><App /></div>;
}

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true' ? '/dashboard/' : '/login/';
const rumahNo = (no: string) => L.houses.find((h) => h.no === no);

function Coba() {
  const h = rumahNo('33')!, pay = payOf(h), [step, setStep] = useState('isi'), box = useRef<HTMLDivElement>(null), lastStep = useRef(step);
  useEffect(() => { if (lastStep.current === step) return; lastStep.current = step; box.current!.focus({ preventScroll: true }); box.current!.scrollIntoView({ block: 'nearest' }); }, [step]);
  return <><div className="d-head" key="head" ref={box} tabIndex={-1} style={{ outline: 'none' }}><Plate no={h.no} lg /><div className="grow"><h2>{h.name}</h2><p>{step === 'isi' ? 'Terima pembayaran' : 'Pratinjau kuitansi'}</p></div></div>
    {step === 'isi' ? <Entry key="entry" h={h} pay={pay} autoFocus={false} onNext={() => setStep('periksa')} />
    : <><div key="draft" className="d-body langkah"><div className="sunk"><Paper draft r={pay.draft()} /></div></div><div key="actions" className="d-foot"><p className="hint">Di halaman ini tidak ada yang dicatat.</p><div className="acts"><Btn size="lg" onClick={() => setStep('isi')}>Ubah</Btn><Btn kind="primary" size="lg" href={`${DEMO}#/tagihan/${h.id}`}>Buka rumah 33 di demo</Btn></div></div></>}</>;
}
function Kertas() {
  const batal = L.receipts.find((r) => r.void), dua = L.receipts.find((r) => new Set(r.items.map((x) => x.p)).size > 1);
  return <><Paper r={dua!} /><Paper r={batal!} /></>;
}
function ContohMeter() {
  const [last, setLast] = useState<string | null>(null), l = L.unread().slice(0, 2), b = last ? L.bills.find((x) => x.id === last) : null;
  const lanjut = (id: string) => { setLast(id); setTimeout(() => document.querySelector<HTMLElement>('#meter [data-meter]')?.focus({ preventScroll: true }), 30); };
  return <div className="card">{l.map((x) => <MeterRow key={x.id} b={x} onSaved={lanjut} />)}
    <p className="foot" role="status">{b ? <>Rumah {L.house(b.h).no}: {num((b.close ?? 0) - (b.open ?? 0))} {b.unit}, ditagih <b className="num">{rp(b.amount ?? 0)}</b>.</> : `${L.unread().length} meter belum diisi. Coba angka akhir ${num((l[0].open ?? 0) + 14)} untuk rumah ${L.house(l[0].h).no}.`}{!l.length && <> <a className="link" href={`${DEMO}#/meter`}>Buka di demo</a></>}</p></div>;
}
function ContohLaporan() {
  const data = L.periods.map((m) => ({ k: m, t: MONTHS[+m.slice(5) - 1].slice(0, 3), full: periodName(m), v: L.cash(m).total })), c = L.closes.at(-1)!;
  return <div className="card"><header><div><h2>Uang masuk per bulan</h2><p>Juli sampai Desember 2026</p></div></header><div className="isi"><BarChart data={data} height={190} label="Uang masuk per bulan, Juli sampai Desember 2026" /></div>
    <p className="foot">{periodName(c.p)} ditutup {dateText(c.at)}: <b className="num">{rp(c.total)}</b>, {c.n} kuitansi.</p></div>;
}


export function PreviewLanding() {
  const [gerak, setGerak] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => {
    // Landing exercises stay independent of edits in the embedded demo.
    L = new Ledger('normal');
    root = () => redraw((value) => value + 1);
    const sample = rumahNo('33');
    if (sample) { payOf(sample).allocate(100000); mem.draft[sample.id].cash = '100.000'; }
    redraw((value) => value + 1);

    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const syncMotion = () => setGerak(motion.matches);
    motion.addEventListener('change', syncMotion);
    syncMotion();
    const bilah = document.querySelector<HTMLElement>('.rt-preview .bilah');
    const onScroll = () => bilah?.toggleAttribute('data-gulir', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const reveal = new IntersectionObserver((entries) => entries.filter((entry) => entry.isIntersecting).forEach((entry, index) => {
      (entry.target as HTMLElement).style.setProperty('--jeda', `${Math.min(index, 3) * .08}s`);
      (entry.target as HTMLElement).dataset.tampak = '';
      reveal.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.rt-preview [data-masuk]').forEach((element) => reveal.observe(element));
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.rt-preview .bilah .tautan a')];
    const sections = new IntersectionObserver((entries) => entries.forEach((entry) => {
      const link = links.find((item) => item.hash === `#${entry.target.id}`);
      if (!link) return;
      if (entry.isIntersecting) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
    }), { rootMargin: '-45% 0px -54% 0px' });
    links.forEach((link) => { const section = document.querySelector(link.hash); if (section) sections.observe(section); });
    const menu = document.querySelector<HTMLElement>('.rt-preview #menu-depan');
    const closeMenu = (event: Event) => { if ((event.target as Element).closest('a')) menu?.hidePopover(); };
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
    let lenis: Lenis | null = null;
    const findTarget = (hash: string) => {
      try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
    };
    const onNativeScroll = () => {
      if (lenis && Math.abs(window.scrollY - lenis.animatedScroll) > 1.5) lenis.reset();
    };
    const onAnchorClick = (event: globalThis.MouseEvent) => {
      if (!lenis || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement && Boolean(node.href));
      if (!anchor || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      const target = findTarget(url.hash);
      if (!target) return;
      event.preventDefault();
      lenis.reset();
      if (target.hasAttribute('tabindex')) target.focus({ preventScroll: true });
      lenis.scrollTo(target, { offset: 0 });
      if (location.hash !== url.hash) history.pushState(null, '', url.hash);
    };
    const onPop = () => { lenis?.reset(); };
    const onAnchorHash = () => {
      if (!lenis || !location.hash) return;
      const target = findTarget(location.hash);
      if (!target) return;
      lenis.reset();
      lenis.scrollTo(target, { offset: 0 });
    };
    const updateLenis = () => {
      if (eligible.matches && !lenis) {
        lenis = new Lenis({ autoRaf: true, lerp: .14, anchors: false });
        window.addEventListener('scroll', onNativeScroll, { passive: true });
        document.addEventListener('click', onAnchorClick);
        window.addEventListener('popstate', onPop);
        window.addEventListener('hashchange', onAnchorHash);
      } else if (!eligible.matches && lenis) {
        window.removeEventListener('scroll', onNativeScroll);
        document.removeEventListener('click', onAnchorClick);
        window.removeEventListener('popstate', onPop);
        window.removeEventListener('hashchange', onAnchorHash);
        lenis.destroy();
        lenis = null;
      }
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
      window.removeEventListener('scroll', onNativeScroll);
      document.removeEventListener('click', onAnchorClick);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onAnchorHash);
      reveal.disconnect();
      sections.disconnect();
      lenis?.destroy();
    };
  }, []);
  return <div className={cx('rt-preview', gerak && 'gerak')}><div className="depan" id="atas" tabIndex={-1}>
<a className="lompat" href="#isi">Lompat ke isi</a>

<header className="bilah">
  <div className="lebar">
    <a className="merek" href="#atas" aria-label="RT Billing, ke bagian atas"><span className="logo" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect y="7" width="4" height="8" rx="1" /><rect x="6" y="1" width="4" height="14" rx="1" /><rect x="12" y="10" width="4" height="5" rx="1" opacity=".55" /></svg></span>RT Billing</a>
    <nav className="tautan" aria-label="Utama"><a href="#manfaat">Dashboard</a><a href="#fitur">Fitur</a><a href="#cara">Cara kerja</a><a href="#tanya">Tanya jawab</a></nav>
    <a className="btn primary nav-cta" href={DEMO}>{DEMO === '/dashboard/' ? 'Coba demo' : 'Masuk'}</a>
    <button type="button" className="btn ghost icon buka-menu" {...({ popovertarget: 'menu-depan' } as Record<string, unknown>)} aria-label="Buka navigasi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" /></svg></button>
    <nav className="menu-depan" id="menu-depan" {...({ popover: 'auto' } as Record<string, unknown>)} aria-label="Menu"><a href="#manfaat">Dashboard</a><a href="#fitur">Fitur</a><a href="#cara">Cara kerja</a><a href="#tanya">Tanya jawab</a></nav>
  </div>
</header>

<main id="isi" tabIndex={-1}>
  <Hero />

  <section className="signature" aria-labelledby="h-denah-story">
    <div className="lebar signature-grid">
      <div className="signature-copy">
        <p className="section-label">Denah tagihan</p>
        <h2 id="h-denah-story">Satu petak, satu rumah.</h2>
        <p>Pilih status untuk menyorot rumah yang perlu ditindaklanjuti. Ketuk petak untuk melihat rincian tagihannya.</p>
        <a className="signature-link" href={`${DEMO}#/warga`}>Lihat daftar warga <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a>
        <p className="signature-foot">Denah ini menggunakan data rekaan.</p>
      </div>
      <div id="denah" tabIndex={-1} className="denah-showcase" data-masuk><Denah /></div>
    </div>
  </section>

  <section className="fitur" id="fitur" aria-labelledby="h-fitur">
    <div className="lebar">
      <div className="feature-heading"><p className="section-label">Coba langsung</p><h2 id="h-fitur">Dari pembayaran ke kuitansi.</h2><p>Ubah nominal pembayaran untuk melihat pembagian iuran. Draf ini tidak disimpan.</p></div>

      <article className="belah feature-row" aria-labelledby="h-bayar">
        <div className="kata"><p className="feature-index">Pembayaran</p><h3 id="h-bayar">Satu pembayaran untuk beberapa iuran.</h3><p>Di demo, pembayaran dapat dicatat penuh atau bertahap. Tinjau draf kuitansi sebelum menyimpan.</p><p className="coba-kata">Coba masukkan Rp90.000 untuk rumah 33. Berapa sisa tagihannya?</p></div>
        <div id="coba" className="hidup coba" data-masuk><Coba /></div>
      </article>

      <article className="belah balik feature-row" aria-labelledby="h-kuitansi">
        <div className="kata"><p className="feature-index">Kuitansi</p><h3 id="h-kuitansi">Kuitansi bernomor untuk setiap pembayaran.</h3><p>Di demo, nomor kuitansi berlanjut. Pembatalan tetap tersimpan dengan alasan, tanggal, dan nama petugas.</p><p>Unduh PDF, cetak, atau salin teks kuitansi untuk dibagikan.</p><a className="lanjut" href={`${DEMO}#/kuitansi`}>Buka daftar kuitansi <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a></div>
        <div id="kertas" className="hidup kertas" data-masuk><Kertas /></div>
      </article>

      <div className="dua-fitur">
        <article className="detail-feature" aria-labelledby="h-meter"><div className="detail-copy"><p className="feature-index">Meter air</p><h3 id="h-meter">Isi meter, baris demi baris.</h3><p>Masukkan angka akhir, lanjut ke rumah berikutnya, dan periksa ketika pemakaian melonjak.</p></div><div id="meter" className="hidup" data-masuk><ContohMeter /></div></article>
        <article className="detail-feature" aria-labelledby="h-laporan"><div className="detail-copy"><p className="feature-index">Laporan</p><h3 id="h-laporan">Cocokkan uang dengan catatan.</h3><p>Di demo, penerimaan ditampilkan per bulan. Buku dapat ditutup setelah diperiksa.</p></div><div id="laporan" className="hidup" data-masuk><ContohLaporan /></div></article>
      </div>
    </div>
  </section>

  <section className="cara" id="cara" aria-labelledby="h-cara">
    <div className="lebar">
      <div className="section-heading"><p className="section-label">Cara kerja</p><h2 id="h-cara">Dari awal bulan sampai tutup buku.</h2></div>
      <ol>
        <li data-masuk><span className="step-index"><Icon n="home" s={19} />01</span><h3>Daftarkan rumah dan iuran</h3><p>Tentukan iuran tetap dan yang dihitung dari meter.</p><a className="lanjut" href={`${DEMO}#/warga`}>Buka daftar warga</a></li>
        <li data-masuk><span className="step-index"><Icon n="bill" s={19} />02</span><h3>Buat tagihan bulan ini</h3><p>Tinjau tagihan rumah aktif dengan tarif yang berlaku.</p><a className="lanjut" href={`${DEMO}#/tagihan`}>Buka tagihan</a></li>
        <li data-masuk><span className="step-index"><Icon n="drop" s={19} />03</span><h3>Catat meter dan pembayaran</h3><p>Catat angka meter atau uang yang diterima.</p><a className="lanjut" href={`${DEMO}#/meter`}>Buka meter air</a></li>
        <li data-masuk><span className="step-index"><Icon n="chart" s={19} />04</span><h3>Cocokkan, lalu tutup buku</h3><p>Periksa laporan sebelum menutup bulan.</p><a className="lanjut" href={`${DEMO}#/laporan`}>Buka laporan</a></li>
      </ol>
    </div>
  </section>

  <section className="tanya lebar" id="tanya" aria-labelledby="h-tanya">
    <div className="faq-heading"><p className="section-label">Tanya jawab</p><h2 id="h-tanya">Pertanyaan umum</h2><p>Jawaban singkat tentang demo RT Billing.</p></div>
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
    <div className="final-copy"><p className="section-label">Demo interaktif</p><h2 id="h-akhir">Mulai dari satu pembayaran.</h2><p>Buka tagihan rumah 5, masukkan uang yang diterima, lalu periksa draf kuitansinya.</p><a className="btn lg primary" href={`${DEMO}#/tagihan/h5`}>{DEMO === '/dashboard/' ? 'Buka rumah 5 di demo' : 'Masuk'} <svg className="panah" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></a></div>
    <div className="final-signature"><ReceiptFlow /></div>
  </section>
  <footer className="lebar">
    <a className="merek" href="#atas"><span className="logo" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect y="7" width="4" height="8" rx="1" /><rect x="6" y="1" width="4" height="14" rx="1" /><rect x="12" y="10" width="4" height="5" rx="1" opacity=".55" /></svg></span>RT Billing</a>
    <nav aria-label="Halaman"><strong>Halaman</strong><a href="#manfaat">Dashboard</a><a href="#fitur">Fitur demo</a><a href="#cara">Cara kerja</a><a href="#tanya">Tanya jawab</a></nav>
    <nav aria-label="Demo"><strong>Demo</strong><a href={DEMO}>Buka dashboard</a><a href={`${DEMO}#/tagihan`}>Tagihan</a><a href={`${DEMO}#/kuitansi`}>Kuitansi</a><a href={`${DEMO}#/laporan`}>Laporan</a></nav>
    <p className="kecil-depan">Semua nama, rumah, dan nominal dalam demo adalah rekaan.</p>
  </footer>
</div>
</div></div>;
}
