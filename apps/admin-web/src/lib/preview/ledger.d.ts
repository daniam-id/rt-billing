export const MONTHS: string[];
export const TODAY: string;
export function periodName(p: string): string;
export function periodShort(p: string): string;
export function nextPeriod(p: string): string;
export function dateText(d: string): string;
export function monthOf(d: string): string;
export function dueDate(p: string): string;
export function sameKey(t: string): string;
export const nf: Intl.NumberFormat;
export function num(n: number): string;
export function rp(n: number): string;
export const natural: Intl.Collator;
export function terbilang(n: number): string;
export function parseRupiah(text: string): number;
export function parseMeter(t: string): number;
export function dateShort(d: string): string;

export interface House {
  id: string;
  no: string;
  name: string;
  phone: string;
  active: boolean;
}

export interface Due {
  id: string;
  name: string;
  rate: number;
  unit?: string;
  active: boolean;
}

export interface BillLog {
  open: number | null;
  close: number | null;
  amount: number | null;
  reason: string;
  at: string;
  by: string;
}

export interface Bill {
  id: string;
  h: string;
  p: string;
  d: string;
  due: string;
  rate: number;
  unit?: string;
  open: number | null;
  close: number | null;
  amount: number | null;
  paid: number;
  log?: BillLog[];
}

export interface ReceiptItem {
  bill: string;
  due: string;
  p: string;
  amount: number;
  of: number | null;
  left: number;
  note: string;
}

export interface ReceiptVoid {
  reason: string;
  at: string;
  by: string;
  booked: string;
}

export interface ReceiptDate {
  from: string;
  to: string;
  reason: string;
  at: string;
  by: string;
}

export interface Receipt {
  no: number;
  h: string;
  houseNo: string;
  name: string;
  on: string;
  at: string;
  booked: string;
  late: string;
  by: string;
  dates: ReceiptDate[];
  void: ReceiptVoid | null;
  items: ReceiptItem[];
  total: number;
}

export interface RtProfile {
  name: string;
  place: string;
  officer: string;
}

export interface PayItem {
  id: string;
  amount: number;
  left: number;
}

export interface Wait {
  h: string;
  items: PayItem[];
  key: string;
  on: string;
  late: string;
  recorded: boolean;
  total: number;
}

export interface Close {
  p: string;
  at: string;
  by: string;
  total: number;
  n: number;
}

export interface HouseState {
  open: Bill[];
  can: Bill[];
  due: number;
  ahead: Bill[];
  late: Bill[];
  lateDue: number;
  meter: number;
  of: number;
  done: number;
  paid: number;
  billed: number;
  kind: 'unsure' | 'none' | 'zero' | 'paid' | 'meter' | 'part' | 'open';
}

export interface TotalsDue {
  id: string;
  name: string;
  billed: number;
  got: number;
  left: number;
  n: number;
  of: number;
  unread: number;
}

export interface Totals {
  billed: number;
  got: number;
  left: number;
  bills: number;
  paid: number;
  zero: number;
  houses: number;
  openHouses: number;
  meters: number;
  dues: TotalsDue[];
}

export interface CashDay {
  at: string;
  n: number;
  total: number;
}

export interface Cash {
  in: number;
  fix: number;
  total: number;
  n: number;
  voided: number;
  fixes: Receipt[];
  late: Receipt[];
  periods: [string, number][];
  days: CashDay[];
  receipts: Receipt[];
}

export interface Sheet {
  total: number;
  n: number;
}

export interface HouseFormValues {
  no: string;
  name: string;
  phone: string;
  active: boolean;
}

export interface DueFormValues {
  name: string;
  rate: string;
  active: boolean;
  unit?: string;
}

export interface HouseSaveResult {
  errors?: Record<string, string>;
  id?: string;
}

export interface DueSaveResult {
  errors?: Record<string, string>;
}

export class Ledger {
  kind: string;
  rt: RtProfile;
  houses: House[];
  dues: Due[];
  bills: Bill[];
  receipts: Receipt[];
  last: number;
  keys: Map<string, { body: string; no: number }>;
  periods: string[];
  closes: Close[];
  wait: Wait | null;
  sample?: boolean;
  constructor(kind?: string);
  get period(): string;
  get newest(): string;
  house(id: string): House;
  billsOf(h: string, p?: string): Bill[];
  receipt(no: number): Receipt;
  isLate(b: { p: string }): boolean;
  isAhead(b: { p: string }): boolean;
  left(b: Bill): number;
  status(b: Bill): 'meter' | 'zero' | 'paid' | 'part' | 'open';
  receiptsOf(b: Bill): Receipt[];
  isClosed(m: string): boolean;
  get closable(): string | null;
  sheet(m: string): Sheet;
  closeBook(m: string): Close;
  booking(m: string): string;
  dateError(on: string): string;
  issue(h: string, rows: [Bill, number][], on: string, at: string, late?: string): Receipt;
  pay(h: string, items: PayItem[], key: string, on?: string, late?: string): { receipt: Receipt; repeated: boolean };
  verify(h: string, items: PayItem[], on: string, late: string): [Bill, number][];
  lose(h: string, items: PayItem[], key: string, on: string, late: string, recorded: boolean): void;
  settle(): Receipt | null;
  guard(h: string): void;
  void(no: number, reason: string): void;
  undo(no: number, reason: string, at: string): void;
  redate(no: number, on: string, reason: string): void;
  prevMeter(b: Bill): Bill | null;
  meterNotes(b: Bill, open: number, close: number): string[];
  saveMeter(id: string, open: number, close: number): Bill;
  fixMeter(id: string, open: number, close: number, reason: string): Bill;
  unread(): Bill[];
  bill(house: House, p: string, due: Due): Bill;
  createPeriod(p: string): number;
  canUndo(p: string): boolean;
  undoPeriod(p: string): void;
  unbilled(): House[];
  completePeriod(): number;
  saveHouse(id: string | undefined, v: HouseFormValues): HouseSaveResult;
  deleteHouse(id: string): boolean;
  saveDue(id: string | undefined, v: DueFormValues): DueSaveResult;
  state(h: House, p?: string): HouseState;
  before(p: string): { h: House; l: Bill[]; due: number }[];
  totals(p: string): Totals;
  cash(p: string): Cash;
  arrears(): { h: House; s: HouseState }[];
  check(): boolean;
}

export function noText(n: number): string;
export function getPreviewLedger(): Ledger;
export function initializePreviewLedger(kind?: string): Ledger;
export function savePreviewLedger(ledger?: Ledger): void;
export function resetPreviewLedger(kind?: string): Ledger;
