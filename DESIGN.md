# KineticLog Design Direction

Identity: KineticLog is a local-first strength and workout tracker for lifters logging sets, reps, RIR/RPE, warm-up ramps, and next-session target weights on the web, installed PWA, and Android APK.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Palette (R-01, R-21, R-25, R-29)

The owner explicitly chose a Material You (M3) Purple-Black dark palette (default for dim gym lighting and OLED phones) paired with a fully functional Purple-White light toggle. Neutral grounds and containers carry the layout; purple is reserved for primary actions, active states, and key progression readouts.

| Role | Token | Dark | Light | Reason |
| --- | --- | --- | --- | --- |
| Ground | `--canvas` | `#08070c` | `#ffffff` | High-contrast neutral surface with subtle violet bias |
| Surface low | `--surface-low` | `#100d18` | `#faf8ff` | Recessed inputs, panels, and solid bottom bars |
| Surface track | `--surface-track` | `#151122` | `#f4effc` | Primary M3 tonal card container |
| Surface high | `--surface-toggle` | `#201a33` | `#ebe3fa` | Hover and secondary interactive state |
| Surface highest | `--surface-highest` | `#2c2444` | `#e0d5f6` | Slider and switch tracks |
| Primary | `--primary` | `#7c3aed` | `#6d28d9` | Owner-selected brand action color (white text passes 5.70:1 dark, 7.10:1 light) |
| Primary container | `--primary-container` | `#321f5e` | `#e9ddff` | Active pill navigation, selected tabs, focal readout card |
| Secondary container | `--secondary-container` | `#221b36` | `#f0e9fc` | Secondary action pills without competing with primary |
| Accent text | `--primary-bright` | `#c084fc` | `#6d28d9` | High-contrast numeric highlights and links (7.00:1 dark, 6.29:1 light on track) |
| Interactive border | `--key-border` | `#6d6191` | `#7c6f9e` | Meets WCAG 1.4.11 non-text contrast (3.32:1 dark, 4.02:1 light on track) |
| Subtle text | `--ink-subtle` | `#8f86ab` | `#61577d` | Passes AA normal text (5.43:1 dark, 5.87:1 light on track) |
| Positive status | `--positive` | `#4ade80` | `#166534` | Increase weight state, always paired with text label (10.62:1 dark, 6.32:1 light) |
| Warning status | `--warning` | `#fbbf24` | `#92400e` | Deload or hold-caution state, always paired with text label (11.08:1 dark, 6.28:1 light) |
| Danger | `--danger` | `#f87171` | `#b91c1c` | Destructive and error states (6.95:1 dark, 5.73:1 light) |

## Typography (R-06)

- `Reddit Sans` for headings, body copy, navigation, and form labels: clean humanist grotesk with open apertures that stays legible between gym sets.
- `JetBrains Mono` strictly for numeric readouts (`tabular-nums`), dates, units, and compact field metadata: fixed-width digits prevent columns from shifting while editing weight or watching the rest countdown.
- Uppercase metadata tracking is capped at `0.06em` to avoid wide-tracked uppercase boilerplate.

## Radius Ladder (R-11)

- Cards and dialogs: `24px` (`m3-card`) and `28px` (`m3-card-elevated`, dialogs) for distinct M3 tonal containers.
- Inputs, textareas, and nested tonal rows: `14px` to `16px` so fields read clearly as editable areas rather than pills.
- Status and data tags (e.g. `+2.5 kg Increase`, `e1RM`, `Local only`): `10px` rounded rectangles to separate read-only data from clickable actions.
- Primary buttons, action chips, nav pills, and segmented tabs: `9999px` stadium pills matching the M3 interaction language.

## Glass, Shadow, Glow & Motion (R-10, R-12, R-13, R-19)

- Backdrop blur (`.kinetic-frosted-bar`) is capped at **1 element** per view: the sticky top `<header>`. Bottom action bars and the mobile bottom navigation use solid `.kinetic-solid-bar` (`--surface-low`).
- Shadows appear only on elevated floating chrome (`shadow-up-bar` on the sticky action bar, `shadow-stuck` on the mobile drawer and timer FAB). Cards sit flat using tonal contrast and 1px hairline borders.
- Zero decorative glows, background grids, or ambient radial orbs.
- Motion stays at `MOTION 1`: hover/active brightness shifts, smooth collapse transitions, timer progress width, and subtle numeric interpolation that respects `prefers-reduced-motion: reduce`.

## Layout, Rhythm & Identity Motif (R-05, R-14, R-20, R-31)

- Identity motif: the geometric `K` barbell-pillar emblem (`BrandMark`), paired with the `tabular-nums` progression readout linking last session performance to the next target weight.
- Landing page rhythm varies deliberately: centered editorial hero over a tonal interactive session showcase, asymmetric split history preview, full-width flagship progression feature panel followed by a 3-column open typographic strip separated by hairlines (no copy-paste 2x2 icon box grid), two-column FAQ accordion, and solid tonal closing band.
- App screens follow the job on screen: single-column logger focused on active sets and next-workout targets, history calendar + searchable list, centered rest timer, tabbed analytics led by Next Targets, and single-column Settings hub.
- Responsive states cover phone (`<640px`), tablet (`640px to 1023px`), and desktop (`>=1024px`). All interactive targets meet `44px` minimum height on touch screens.

## Icons & Copy (R-02, R-04, R-08, R-15, R-16)

- Lucide icons are retained as a consistent thin-stroke functional set paired with visible text or `aria-label` names. Generic AI glyphs (sparkles, stars, magic wands, robots) are excluded.
- Copy stays direct, plain, and specific to strength training: no em dashes, no fabricated stats or testimonials, no generic CTAs, and no marketing buzzwords.
