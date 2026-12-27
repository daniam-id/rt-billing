# DESIGN.md: RT-Billing

## Identity

RT-Billing is the ledger for a neighborhood's monthly dues. It replaces the treasurer's notebook and spreadsheet with one auditable record: flat dues, water bills read from a meter, and payments marked by the treasurer. The interface should feel like a well-kept ledger: calm, exact, and easy to defend at the next neighborhood meeting.

## Personality

- Calm, not sterile. Plenty of white space, one clear action per screen, and no decoration that competes with the numbers.
- Exact, not cold. Money, meters, and dates use tabular numerals and consistent formats. Empty values say what they are.
- Local, not corporate. Indonesian copy on the public pages and newer panels, plain English on the older admin screens. No marketing voice.
- Plain-spoken. Labels name the object or the action. No buzzwords, no em dashes, no invented claims.

## Design Read

Reading this as: a bookkeeping admin dashboard and public product page for RT/RW treasurers and residents, in a clean paper-ledger visual language, dial ENERGY 1 / RHYTHM 2 / MOTION 2.

## Dials

- **ENERGY 1 (calm):** the product is a utility used monthly, often in daylight and often on a phone. The page states what it does and gets out of the way.
- **RHYTHM 2 (consistent with a few breaks):** the app shell is consistent; the landing uses a split hero, a three-step example, a dashboard preview, a ruled data-rules list, a short FAQ, and a compact service footer.
- **MOTION 2 (state transitions and feedback):** GSAP-driven transitions for route changes, dialogs, drawers, accordions, reveals, and data updates, all between 120ms and 500ms with power2/power3 easing. No decorative loops, parallax, or scroll-jacking.

## Palette

| Token | Value | Use | Reason |
|---|---|---|---|
| `canvas` | `#FFFFFF` | Page and card surfaces | Paper is the base of a ledger. |
| `surface` | `#F8FAFC` | Section bands, table headers, quiet panels | Separates groups without a shadow. |
| `border` | `#E2E8F0` | Structural rules, card edges, dividers | Keeps the page quiet and flat. |
| `border-control` | `#7C8A9E` | Input, select, and secondary button boundaries | 3.5:1 on white, so controls meet WCAG 1.4.11. |
| `text-primary` | `#0F172A` | Headings, values, table text | Ink. |
| `text-secondary` | `#475569` | Body copy, labels, hints | 7.2:1 on surface. |
| `text-muted` | `#64748B` | Secondary hints and placeholders | 4.55:1 on surface, still AA. |
| `brand` | `#2563EB` | Primary action, active navigation, links, focus ring, progress | One deliberate accent. |
| `success` | `#047857` | Paid, active, completed | Status only. |
| `warning` | `#B45309` | Pending | Status only. |
| `danger` | `#B91C1C` | Overdue, destructive actions, errors | Status only. |

Tints and states: `brand-soft` `#EFF6FF`, `brand-border` `#BFDBFE`, `brand-hover` `#1D4ED8`, `brand-active` `#1E40AF`; `success-soft` `#ECFDF5`, `success-border` `#A7F3D0`; `danger-soft` `#FEF2F2`, `danger-border` `#FECACA`, `danger-hover` `#991B1B`, `danger-active` `#7F1D1D`; `warning-soft` `#FFFBEB`, `warning-border` `#FDE68A`; `border-strong` `#CBD5E1`. Components use these tokens instead of raw Tailwind palette shades.

R-29: two core neutrals (ink and paper) plus one accent (brand blue). Status colors are semantic and never used for decoration. No purple or violet. No gradients, glows, or drop shadows.

R-01: hierarchy comes from surface tone, rules, type size, and weight, not from gradients or glows.

R-12: no shadows. Elevation is expressed by a border and a surface change; modals use the native dialog backdrop.

R-11: radius scale is deliberate: 6px for small chips and icon tiles, 8px for buttons and inputs, 12px for cards and panels, full for status badges and avatars. Not every element is a pill.

R-21: light-only. Reason: the product is a paper-ledger replacement read in daylight, compared against printed receipts, and used by treasurers who are not power users. A dark theme would invert the ledger metaphor and is not requested, so no toggle is shipped.

## Typography

- **Inter**, bundled through `next/font` with `display: swap`. Reason: its tall x-height and open numerals stay legible at 12 to 14px in dense tables and rupiah amounts, and bundling keeps the dashboard identical offline. It is chosen for numeric clarity, not as a default.
- **Scale:** 12/16, 13/18, 16/24, 20/28, 24/32, 30/36, 36/40, 48/56, 60/64. Headings step down at breakpoints; body stays at 16px on phones and 13 to 14px in dense tables.
- **Monospace:** only for house numbers (`A-01`) in tables and previews, meter readings, and step numbers. Reason: house numbers are identifiers read down a column, meter digits must align, and step numbers read as ledger entries. The hero plate uses display Inter so the number reads as a printed plate, not code. No monospace headings.
- **Case:** sentence case for labels, table headers, badges, and buttons. No uppercase tracking labels.
- **Numerals:** `tabular-nums` on every amount, count, meter, and date.

## Spacing and Layout

- 4px base unit. Landing sections use `py-16` on mobile and `py-24` on desktop; app pages use `space-y-6`; cards use `p-4` to `p-8`.
- Whitespace and hairline rules group content. Cards group a distinct record, form, or feature, never nested inside another bordered card.
- Landing rhythm follows a split hero, a ruled three-step ledger example, a dashboard preview panel, a ruled data-rules list, a short FAQ, and service information alongside the closing actions. Each section uses a different composition: the story is a three-column grid, the preview pairs an intro with one admin-style panel, the rules pair a heading with a ruled numbered list, and the FAQ is a centered narrow column.
- App shell: 256px sidebar on desktop, drawer on mobile, sticky 56px mobile top bar, content capped at `max-w-7xl`. Transaction rows become cards below `xl` (1280px) so all seven columns stay visible without horizontal scrolling; the household table hides secondary columns.
- Breakpoints follow content: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. Touch targets are 44px up to `lg`; desktop controls may be 36px.

## Components

- **Buttons:** primary (brand fill), secondary (control border), danger (outline), danger-solid (filled destructive confirm), ghost. Distinct hover, active, and disabled states. No decorative arrows.
- **Inputs and selects:** visible label, 44px touch height, 16px text on phones to prevent iOS zoom, control border at 3:1, red border plus text error on invalid.
- **Badges:** status only, pill with a dot; neutral type labels use a 6px radius. A dot marks a real status, never decoration.
- **Tables:** sentence-case headers, ruled rows, tabular numerals, house numbers in monospace, row actions with text on desktop and accessible names on mobile.
- **Cards and panels:** one container layer, no shadow, 12px radius. The dashboard summary is one panel with a primary collected figure and three supporting rows, not four identical stat cards.
- **Modals:** native `<dialog>`, focus moved inside, Escape closes, backdrop click closes, focus returns to the trigger. Mobile navigation uses a drawer.
- **Disclosures:** FAQ answers use native `<details>`/`<summary>` so they open with click, Enter, or Space without JavaScript. The plus icon rotates 45 degrees when open; no scripted height animation hides the answer.
- **States:** every data view has empty, loading, and error states that name the cause and the next action.

## Motion

Motion is feedback, not decoration. Every animation either confirms an action, shows where a change came from, or keeps the eye on the number that changed. The system is built on GSAP 3.15 with `@gsap/react`; tokens live in `apps/admin-web/src/lib/motion.ts` and plugin registration in `apps/admin-web/src/lib/gsap.ts` (defaults: `power2.out`, 0.24s; `ScrollTrigger.config({ ignoreMobileResize: true })`).

### Tokens

| Token | Value | Use |
|---|---|---|
| `duration.base` | 0.2s | Fade-in for notices, empty and error states; modal backdrop; row restore |
| `duration.page` | 0.24s | Route transition |
| `duration.modal` | 0.24s | Dialog open |
| `duration.drawer` | 0.3s | Mobile navigation drawer open |
| `duration.reveal` | 0.42s | Landing scroll reveal |
| `duration.count` | 0.5s | KPI count-up, KPI bar first fill, preview collection bar |
| `duration.exit` | 0.14s | Dialog and row exit (drawer close adds 0.04s) |
| `duration.accordion` | 0.28s | GettingStarted expand and collapse |
| `ease.out` | `power2.out` | Default enter and state change, reveals, count-up |
| `ease.outStrong` | `power3.out` | Dialog and drawer open, sidebar indicator |
| `ease.inOut` | `power2.inOut` | GettingStarted collapse |
| `ease.in` | `power2.in` | Exits |
| `distance.micro` | 4px | FadeIn rise |
| `distance.page` | 8px | Route transition and preview total rise |
| `distance.reveal` | 12px | Scroll reveal slide |
| `distance.dialog` | 8px | Dialog rise |
| `scale.dialog` | 0.98 | Dialog open start |
| `scale.dialogExit` | 0.99 | Dialog exit end |
| `stagger.base` | 0.06s | Preview notes reveal |

CSS handles hover and focus color transitions (150ms), button press scale (0.98 via `active`, 150ms), FAQ plus rotation (200ms), icon swap (200ms), skeleton pulse (1.5s), and spinner spin.

### What moves and why

- **Route changes:** `PageTransition` fades and rises content 8px over 0.24s on pathname change in `ProtectedShell` and `PublicCard`; the main scroll area resets to top. The shell and sidebar stay still so navigation does not flash.
- **Press and hover:** enabled buttons scale to 0.98 on press via the CSS `active` state (150ms transition); hover and focus colors transition in 150ms; landing navigation links change color or underline; table rows change background in 100ms.
- **Dialogs:** native `<dialog>` stays mounted; opening runs a 0.2s backdrop fade and a 0.24s panel timeline (panel opacity 0 to 1, y 8 to 0, scale 0.98 to 1); closing runs a 0.14s exit (opacity to 0, scale to 0.99; drawer 0.18s) while snapshot props keep content stable, then closes. Focus moves inside, Escape and backdrop click close, focus returns to the trigger, and body scroll locks while open. Hidden drawers close instantly.
- **Sidebar and drawer:** the 3px active indicator slides between items with GSAP (y, 0.26s, `power3.out`) instead of jumping; the mobile drawer opens in 0.3s and closes in 0.18s; the RT name line keeps a constant height so renaming does not shift the nav.
- **Accordion:** the GettingStarted panel expands and collapses its height with `power2.out` and `power2.inOut` (0.28s); collapse finishes before unmount.
- **Scroll reveals:** one scoped GSAP timeline reveals the three steps with `power2.out` (0.42s) and 0.06s stagger; stacked steps trigger individually as they enter the viewport. Keep the ledger readable before hydration.
- **Dashboard preview:** the collection bar fills once from 0 to its stored rate (0.5s, `power2.out`) when it enters the viewport; the percentage, KPI figures, and bill rows are readable before hydration. The FAQ uses native `<details>` with no scripted height animation, so answers open without JavaScript.
- **Numbers and progress:** KPI figures count from the previous value to the new one over 0.5s with `formatMoney` rounding so tabular numerals never jitter; the collection progress bar animates `scaleX` from its previous ratio (0.5s on first fill, 0.45s on updates) so the change reads as continuity, not a reset.
- **Loading, empty, and error states:** skeletons keep the 1.5s pulse; the loading pill sits on the skeleton's top border; background refreshes show a fixed bottom-right pill after a 180ms delay so fast refetches do not flash; notices, empty states, and error states fade in over 0.2s.
- **Tables and rows:** rows stagger in at 0.025s each (capped at 0.28s total) when the filter or data set changes; a new household row enters from above; a deleted row fades out before the mutation and restores on error; a new rate card enters; status badges pop when they change; the payment control reserves its message line so marking paid does not shift the row.
- **Icon swap:** the password visibility toggle crossfades and scales between eye and eye-off over 0.2s.

### Reduced motion

`prefersReducedMotion()` is checked before every GSAP animation: under `prefers-reduced-motion: reduce`, animations are skipped entirely and the final state is applied immediately (dialogs, accordions, reveals, count-up, the preview collection bar, and page transitions are instant). The global CSS rule also collapses animation and transition durations to near zero. Content is never gated on motion.

### Performance and restraint

Only `transform` and `opacity` are animated, except accordion height and margin, the dialog backdrop color variable, and the KPI count-up text. `useGSAP` scopes and reverts every tween on unmount. There are no infinite decorative loops, parallax, scroll-jacking, or pinned sections. The story plays once per layout. Stacked steps trigger individually as they enter the viewport. `ScrollTrigger.refresh()` runs after fonts load.

## Icons

Custom 24px stroke icons at 1.75 weight, drawn for the product's objects: dashboard grid, house, receipt, ledger, settings sliders, menu, close, plus, check, alert triangle, alert circle, check circle, info, search, log out, pencil, trash, eye, eye-off, loader, inbox, and refresh. No sparkles, stars, lightning, robots, or orbs. Icons are paired with text and marked `aria-hidden` when decorative.

## Identity Motif

**House-number plates and ruled ledger rows.** Monospace house numbers (`A-01`) in tables and previews, display Inter on the hero plate, tabular currency, hairline rules, and the house mark repeat across the landing previews, the app tables, and the brand mark. The motif comes from the product's own data, not from a trend.

## R-31 Decision Reasons

- **Why blue `#2563EB`?** It is the one accent, used for the primary action, active navigation, links, focus, and progress; it reads as ink blue, not a gradient.
- **Why Inter?** Tall x-height and open numerals keep dense tables and rupiah amounts legible; bundled for offline consistency.
- **Why no shadows?** A ledger is flat paper; borders and surface tone separate layers without making the page float.
- **Why light-only?** The product replaces a paper ledger read in daylight and compared with printed receipts; a dark mode would invert that metaphor.
- **Why cards only for records and forms?** Cards separate distinct objects; grouping by whitespace and rules avoids nested boxes.
- **Why 44px targets?** Treasurers use phones at the gate and at meetings; 44px is the minimum reliable thumb target.
- **Why no arrows on buttons?** The label already names the action; arrows on every button are decoration.
- **Why no gradients or glows?** They add no hierarchy to a bookkeeping tool and compete with the numbers.
- **Why sentence-case labels?** Uppercase tracking slows reading and reads as a template; sentence case matches the plain-spoken voice.
- **Why a ruled workflow list instead of three icon cards?** The three steps are a real sequence; a ruled list shows order and outcome without the round-icon template.
- **Why a summary panel instead of four stat cards?** The treasurer's first question is "how much is collected?", so one figure leads and three supporting metrics follow.
- **Why GSAP?** One timeline and easing system covers React transitions, ScrollTrigger reveals, and `matchMedia` reduced-motion handling with scoped cleanup, without adding a second animation library.
- **Why MOTION 2 instead of more?** The product is a monthly ledger; motion confirms state changes and never competes with the numbers.
- **Why no parallax, scroll-jacking, or loops?** They slow a treasurer on a phone and add no information to a ledger.
- **Why 0.24s route and dialog transitions?** Long enough to read as movement, short enough that a treasurer marking a payment never waits on the interface.
- **Why a 0.98 press scale?** It is visible on a 44px touch target without looking bouncy; 0.95 reads as a toy.
- **Why do reveals fire once?** Re-animating content on every scroll back is distraction; the reveal is an entrance, not a loop.
- **Why instant under reduced motion?** Motion sensitivity is real, and the ledger must remain fully usable with zero animation.
- **Why a single dashboard preview instead of tabs?** The landing only needs to show what the dashboard looks like; tabs added interaction without information. One panel mirrors the admin KPIGrid and TransactionTable, and its figures are derived from the same five illustrated rows.
- **Why a ruled numbered list for data rules?** The three rules are statements, not a sequence; a ruled list reads like ledger clauses and avoids a third card grid.
- **Why native `<details>` for the FAQ?** Answers must open without JavaScript and with keyboard; native disclosure needs no script and never hides content behind client state.
- **Why only the collection bar animates in the preview?** It shows the collection rate as a proportion; the rest stays still so nothing competes with the numbers.
- **Why remove the hero kicker?** The headline and subheadline already name the product and the job; a kicker above the H1 added a line of reading without a fact.
- **Why dot-plus-text status in the landing previews?** The app's status badge uses a dot and text; matching it keeps the illustration honest to the real UI and avoids a checkmark glyph that appears nowhere else.
- **Why tokens instead of raw Tailwind palette shades?** Tokens keep the palette to ink, paper, one accent, and semantic status colors; raw blue, emerald, slate, and red shades drift from the documented values.
- **Why cards below 1280px for the transaction table?** Seven columns need the full content width; below 1280px the card layout keeps status and actions visible without horizontal scrolling.
- **Why 44px footer summary and FAQ link?** Treasurers use phones; every control meets the 44px thumb target.
- **Why no first-load animation on rate cards?** Motion is feedback for a change; the initial list is not a change. New rate cards still enter.
- **Why no unused motion tokens?** Tokens that nothing consumes are dead code; the table lists only what moves.

## Buku iuran publik dan tinjauan pembayaran

Gunakan Inter Latin variabel lokal (lisensi OFL di samping font). Landing memakai garis buku kas, nomor rumah dan ilustrasi rumah biru. Rumah A-07, Juni 2026 dan pembayaran air adalah data ilustrasi. Meter 120 hingga 145 menghasilkan 25 m³ × Rp3.500 = Rp87.500. Pertahankan angka, label dan tautan dasar pada HTML awal. Tampilkan Daftar RT hanya setelah status terbuka terkonfirmasi. Mode demo memakai Coba demo dan menjelaskan penyimpanan lokal.

ScrollTrigger memicu satu urutan pada desktop dan tiap langkah saat terlihat pada ponsel. Catatan bergeser, garis meter terbentuk, lalu nominal dan tanda lunas mendapat penekanan. Gunakan token motion yang ada tanpa pin atau scrub. Semua informasi tersedia pada kondisi akhir tanpa gerakan.

Di bawah 1280px, tampilkan baris transaksi sebagai kartu dengan nomor rumah dan status di atas, lalu keluarga, jenis iuran, nominal, meter bila perlu dan tindakan. Gunakan Belum dibayar untuk Pending dan Tunggakan untuk Overdue. Sebelum mutasi pembayaran, tampilkan dialog dengan fokus awal pada Batal. Perubahan data menutup tinjauan. Jika respons tidak pasti, minta pemeriksaan status sebelum menawarkan percobaan berikutnya.

Setelah cerita tiga langkah, landing menambahkan tiga bagian ringkas sebelum penutup: pratinjau dashboard (satu panel dengan label Data ilustrasi, angka Terkumpul, Total tagihan, Tunggakan, dan Persentase terkumpul dihitung dari lima baris tagihan yang sama), aturan data (tiga poin yang cocok dengan kode: isolasi `rtId` per RT, kunci tagihan lunas, dan snapshot tarif per periode), dan FAQ empat pertanyaan dengan `<details>` native. Footer tetap memakai placeholder jujur. Identitas pengelola, kontak bantuan, kebijakan privasi, dan ketentuan layanan adalah prasyarat dari pemilik sebelum promosi publik dan tidak boleh dikarang.
