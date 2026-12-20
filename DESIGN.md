# KineticLog Design Direction (v3.0.0)

Identity: KineticLog is a local-first strength and workout tracker for web, installed PWAs, and Android APKs built around Google Material You (Material 3 Expressive) tonal surfaces, clear humanist typography, fast one-thumb gym logging, and algorithmic next-workout weight progression.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Typography (R-06)

- `Plus Jakarta Sans` (`500`, `600`, `700`) for display titles, page headings, card titles, KPI numbers, and the rest countdown: warm geometric grotesk matching Google Material 3 Expressive headers without cybercore or terminal styling.
- `Roboto Flex` (`400`, `500`, `600`, `700`) for prose, navigation, labels, set rows, and metadata: Google's variable Material 3 UI family keeps dense mobile set logging calm and readable between sets.
- Zero monospace fonts and zero all-caps wide-tracked eyebrow labels anywhere in the UI. Numeric columns use proportional `tabular-nums` so weights, reps, dates, and timers never jitter.

## Palette System (R-01, R-21, R-25, R-29)

The app ships authentic Material 3 tonal surface ladders in both Dark and Light modes, with Purple as the default plus three selectable Material You accents in Settings (`Pixel Blue`, `Sage Green`, `Warm Terracotta`). Verified with `antislop-human/contrast-check.py` (minimum 4.5:1 normal text, 3.0:1 non-text UI border):

| Theme (mode) | Canvas | Track | Primary / On-Primary | Ink / Track | Subtle / Track | Key Border / Track | Positive / Warning / Danger |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Purple (dark) | `#141218` | `#211f26` | `#d0bcff` / `#381e72` (7.71:1) | `#e6e0e9` (12.57:1) | `#a8a1b2` (6.52:1) | `#938f99` (5.14:1) | 9.30 / 9.88 / 9.54 |
| Purple (light) | `#fef7ff` | `#f3edf7` | `#6750a4` / `#ffffff` (6.44:1) | `#1d1b20` (14.85:1) | `#5e5966` (5.90:1) | `#79747e` (3.96:1) | 5.55 / 5.56 / 5.69 |
| Pixel Blue (dark) | `#111318` | `#1d2024` | `#aac7ff` / `#0a305f` (7.70:1) | `#e2e2e9` (12.68:1) | `#a0a4b0` (6.57:1) | `#8e9099` (5.14:1) | 9.34 / 9.91 / 9.63 |
| Pixel Blue (light) | `#f9f9ff` | `#ededf4` | `#415f91` / `#ffffff` (6.42:1) | `#191c20` (14.67:1) | `#585c66` (5.74:1) | `#74777f` (3.84:1) | 5.48 / 5.48 / 5.54 |
| Sage Green (dark) | `#11140f` | `#1d211b` | `#a3d398` / `#0d3812` (7.75:1) | `#e1e4da` (12.69:1) | `#9ea698` (6.50:1) | `#8c9388` (5.17:1) | 9.70 / 9.90 / 9.62 |
| Sage Green (light) | `#f7fbf1` | `#ecefe6` | `#3c6939` / `#ffffff` (6.42:1) | `#191d17` (14.69:1) | `#555e52` (5.81:1) | `#72796e` (3.86:1) | 5.49 / 5.49 / 5.55 |
| Terracotta (dark) | `#1a110f` | `#271d1b` | `#ffb5a0` / `#561f0f` (7.74:1) | `#f1dfda` (12.76:1) | `#b69f99` (6.58:1) | `#a08c87` (5.16:1) | 9.38 / 9.96 / 9.68 |
| Terracotta (light) | `#fff8f6` | `#fceae5` | `#8f4c38` / `#ffffff` (6.44:1) | `#231917` (14.75:1) | `#685550` (6.01:1) | `#85736e` (3.86:1) | 5.48 / 5.49 / 5.55 |

`on-primary-container` on `primary-container` and `on-secondary-container` on `secondary-container` exceed 7.1:1 in all four dark palettes and 13.2:1 in all four light palettes. Semantic status colors (`positive`, `warning`, `danger`) always appear alongside text labels and icons.

## Elevation, Surfaces, and Radius Ladder (R-10, R-11, R-12, R-13)

- Borderless Material 3 tonal hierarchy (`--canvas` -> `--surface-low` -> `--surface-track` -> `--surface-toggle` -> `--surface-highest`) separates content instead of heavy outlines or nested bordered boxes.
- Cards and dialogs: `24px` (`m3-card`), `28px` (`m3-card-elevated`, bottom sheets, dialogs).
- Inputs, pickers, warm-up cards, and set rows: `12px` to `20px`.
- Status and model tags (`+2.5 kg Increase`, `Auto · Linear`, `e1RM`): `8px` to `10px` rounded rectangles separating read-only metadata from clickable actions.
- M3 Extended FABs (`Save workout`, `Log session`, `Start session with targets`): `16px` rounded rectangle with subtle elevation (`m3-fab`).
- Buttons, chips, nav pills, and segmented tabs: `9999px` stadium pills matching Material 3 interaction conventions.
- Backdrop blur (`.kinetic-frosted-bar`) is capped at **1 element** per view: the sticky top `<header>`. Bottom bars and the mobile M3 Navigation Bar (`76px` tall, `64x32` active pill) use solid `--surface-low`.
- Shadows appear only on floating chrome (`shadow-up-bar`, `shadow-stuck`, `m3-fab`). Zero decorative glows, radial orbs, or background grids.

## Mobile Logging Ergonomics & Layout Rhythm (R-03, R-05, R-14, R-19, R-20)

- App screens use left-aligned Material 3 page headers (`SectionHeader`), borderless tonal cards, segmented buttons with checkmarks on the active option, and a 5-destination mobile M3 Bottom Navigation Bar (`Log`, `History`, `Timer`, `Progress`, `Settings`).
- Every set row uses: a `44px` complete checkbox, a `44px` warm-up toggle (`W` or working set number), direct numeric inputs paired with inline `+/-` plate-step and rep nudge buttons, and one draggable `44px`-tall M3 effort slider (`24px` thumb) switched between RIR and RPE in Settings.
- Exercise selection uses a searchable Material 3 bottom sheet (`ExercisePickerSheet`) with recent lifts, movement filters, and custom entry.
- Active rest countdowns render an inline M3 bar right on `LogPage` (`-15s`, `+15s`, pause/resume, skip).
- Landing page varies deliberately: centered hero with tonal interactive showcase (live model badge + warm-ups + next target), asymmetric split history preview, flagship algorithmic progression panel plus 3-column open typographic strip, two-column FAQ, and theme-adaptive closing band.
- Motion stays at `MOTION 1`: hover/active brightness shifts, smooth collapse transitions, morphing timer Play/Pause FAB, and progress bar width respecting `prefers-reduced-motion: reduce`.

## Icons, Brand Mark, and Copy (R-02, R-04, R-08, R-15, R-16, R-31)

- `BrandMark` uses CSS theme tokens (`--primary-container`, `--primary`, `--on-primary-container`) so the geometric `K` squircle harmonizes with every Material You accent and mode.
- Functional Lucide icons are paired with visible text or `aria-label` names; generic AI glyphs (`Sparkles`, stars, magic wands) are excluded.
- Copy stays plain, direct, and sentence-case: zero em dashes, zero fabricated metrics or testimonials, zero generic CTAs, and zero buzzwords.
