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
- **RHYTHM 2 (consistent with a few breaks):** the app shell is consistent; landing sections alternate asymmetric copy-and-panel layouts, ruled lists, a centered FAQ, and a closing band instead of repeating one card grid.
- **MOTION 2 (state transitions only):** 150ms color transitions on hover and focus, 200ms dialog and drawer open, and a loading pulse. No entrance choreography, scroll reveal, parallax, or looping decoration.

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

R-29: two core neutrals (ink and paper) plus one accent (brand blue). Status colors are semantic and never used for decoration. No purple or violet. No gradients, glows, or drop shadows.

R-01: hierarchy comes from surface tone, rules, type size, and weight, not from gradients or glows.

R-12: no shadows. Elevation is expressed by a border and a surface change; modals use the native dialog backdrop.

R-11: radius scale is deliberate: 6px for small chips and icon tiles, 8px for buttons and inputs, 12px for cards and panels, full for status badges and avatars. Not every element is a pill.

R-21: light-only. Reason: the product is a paper-ledger replacement read in daylight, compared against printed receipts, and used by treasurers who are not power users. A dark theme would invert the ledger metaphor and is not requested, so no toggle is shipped.

## Typography

- **Inter**, bundled through `next/font` with `display: swap`. Reason: its tall x-height and open numerals stay legible at 12 to 14px in dense tables and rupiah amounts, and bundling keeps the dashboard identical offline. It is chosen for numeric clarity, not as a default.
- **Scale:** 12/16, 13/18, 16/24, 20/28, 24/32, 30/36, 36/40, 48/56, 60/64. Headings step down at breakpoints; body stays at 16px on phones and 13 to 14px in dense tables.
- **Monospace:** only for house numbers (`A-01`), meter readings, and step numbers. Reason: house numbers are identifiers read down a column, meter digits must align, and step numbers read as ledger entries. No monospace headings.
- **Case:** sentence case for labels, table headers, badges, and buttons. No uppercase tracking labels.
- **Numerals:** `tabular-nums` on every amount, count, meter, and date.

## Spacing and Layout

- 4px base unit. Landing sections use `py-16` on mobile and `py-24` on desktop; app pages use `space-y-6`; cards use `p-4` to `p-8`.
- Whitespace and hairline rules group content. Cards group a distinct record, form, or feature, never nested inside another bordered card.
- Landing rhythm: asymmetric hero, product tour with a left heading and right panel, asymmetric feature cards, ruled workflow list, ruled guarantees list, centered FAQ, closing band, three-group footer.
- App shell: 256px sidebar on desktop, drawer on mobile, sticky 56px mobile top bar, content capped at `max-w-7xl`. Tables hide secondary columns on narrow screens and scroll horizontally inside a labelled region.
- Breakpoints follow content: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. Touch targets are 44px up to `lg`; desktop controls may be 36px.

## Components

- **Buttons:** primary (brand fill), secondary (control border), danger (outline), ghost. Distinct hover, active, and disabled states. No decorative arrows.
- **Inputs and selects:** visible label, 44px touch height, 16px text on phones to prevent iOS zoom, control border at 3:1, red border plus text error on invalid.
- **Badges:** status only, pill with a dot; neutral type labels use a 6px radius. A dot marks a real status, never decoration.
- **Tables:** sentence-case headers, ruled rows, tabular numerals, house numbers in monospace, row actions with text on desktop and accessible names on mobile.
- **Cards and panels:** one container layer, no shadow, 12px radius. The dashboard summary is one panel with a primary collected figure and three supporting rows, not four identical stat cards.
- **Modals:** native `<dialog>`, focus moved inside, Escape closes, backdrop click closes, focus returns to the trigger. Mobile navigation uses a drawer.
- **States:** every data view has empty, loading, and error states that name the cause and the next action.

## Icons

Custom 24px stroke icons at 1.75 weight, drawn for the product's objects: house, receipt, ledger, droplet, lock, shield, calendar, wallet, and meter. No sparkles, stars, lightning, robots, or orbs. Icons are paired with text and marked `aria-hidden` when decorative.

## Identity Motif

**House-number plates and ruled ledger rows.** Monospace house numbers (`A-01`), tabular currency, hairline rules, and the house mark repeat across the landing previews, the app tables, and the brand mark. The motif comes from the product's own data, not from a trend.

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
- **Why a product tour instead of a fake browser window?** The product is the dashboard itself; a fake browser chrome is costume, not evidence.
- **Why a ruled workflow list instead of three icon cards?** The three steps are a real sequence; a ruled list shows order and outcome without the round-icon template.
- **Why a summary panel instead of four stat cards?** The treasurer's first question is "how much is collected?", so one figure leads and three supporting metrics follow.
- **Why a ruled guarantees list instead of four cards?** The guarantees are rules, not features; rules read better as a list with one shared container.
- **Why a three-group footer?** The product has a brand block and two real link groups; a four-column template would add empty columns.
