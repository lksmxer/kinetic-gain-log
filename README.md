# KineticLog — Strength & Workout Tracker

[![Deploy to GitHub Pages](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml)
[![Live App](https://img.shields.io/badge/Live-GitHub%20Pages-dafa9c?labelColor=0f0f0f)](https://lksmxer.github.io/kinetic-gain-log/)

**Log every set. Track every PR. Sync only if you want.**

A local-first strength and workout tracker built with the visual system of [APEX](https://github.com/lksmxer/apex) (`jum.us.ci`). Track sets, decimal loads, linked RIR/RPE, warm-up ramps, streaks, volume, and estimated 1RM progression directly in your browser — with optional client-side Google Drive backup and cross-device sync.

![KineticLog active session logger showing Bench Press with 4-step warm-up ramp](./docs/screenshots/log.png)

## Screenshots

All screens below show the built-in 6-session demo training block, loaded from **Data → Load demo**.

| History & streak | Rest timer |
| --- | --- |
| ![History view showing 3-day streak, 7-day activity calendar, search bar, and logged sessions](./docs/screenshots/history.png) | ![Rest timer with tabular countdown, progress rail, presets, and alert controls](./docs/screenshots/timer.png) |
| **Strength progress** | **Volume analysis** |
| ![Strength Progress line chart tracking estimated 1RM and top weight over time](./docs/screenshots/progress-strength.png) | ![Volume Analysis bar chart showing total tonnage per exercise](./docs/screenshots/progress-volume.png) |

| Data & optional Google Drive sync |
| --- |
| ![Data and Sync view with Google Drive OAuth Client ID setup, origin helper, and local backup controls](./docs/screenshots/data-sync.png) |

<p align="center"><img src="./docs/screenshots/mobile.png" width="300" alt="KineticLog mobile workout logger"></p>

## Features

- **Active session logger (`/#/`)** — Autosaved draft in `localStorage` with editable title, date, and session notes, quick actions (`New`, `Repeat last`, `Import`, `Export`), and a 4-up live metric summary (Exercises, Sets Done, Session Volume, Top Est. 1RM).
- **Precision set tracking** — Exercise name autocomplete from built-in lifts and your own history, decimal weight input, linked inverse RIR (0–5) ↔ RPE (5–10) sliders, smart set carry-over (new sets inherit the previous weight/reps/effort), per-exercise notes, and a collapsible 4-step warm-up ramp (`40%`, `60%`, `80%`, `90%`).
- **History & streaks (`/#/history`)** — Consecutive training streak counter, 7-day activity pills, live search across workout titles/dates/exercises, reopen, repeat as template, export, and 2-click delete confirmation.
- **Persistent rest timer (`/#/timer`)** — Keeps ticking while you switch tabs, with a compact indicator in the top nav and sticky bottom bar. Includes a progress rail, `-15s`/`+15s` nudges, presets (`00:30`–`05:00`), duration slider (`5–600s`), Web Audio completion chime, vibration, notifications, and best-effort screen wake lock.
- **Progress analytics (`/#/progress`)** — All-time PR metric cards, **Strength Progress** `LineChart` (estimated 1RM and top weight over time per lift), **Volume Analysis** `BarChart` (active session or all sessions), and expandable **One-Rep Max** cards with a `95%`–`70%` training load reference grid.
- **Optional Google Drive sync (`/#/data`)** — Local-first by default; optionally connect your own Google account via least-privilege `drive.file` scope to save and merge `KineticLog/kinetic-log-vault.json` across devices using deterministic last-write-wins + 90-day tombstone conflict resolution.
- **Data portability** — Export/import single workouts (`.txt`/JSON), full library vault backups (`.json`), or RFC-4180 CSV; load the 6-session demo history; switch between `kg` / `lb` and Dark / Light themes.
- **ZONE_OS calculator** — Bundled companion tool linked straight from the header (`zone-os.html`).

## Design System

KineticLog shares its visual tokens with [APEX](https://github.com/lksmxer/apex). Tokens live in [src/index.css](./src/index.css) with an optional inverted light theme toggled from the header or **Data**.

| Role | Token | Dark (default) | Light |
| --- | --- | --- | --- |
| Ground ("soot") | `--canvas` | `#0f0f0f` | `#ffffff` |
| Surface | `--surface-track` | `#1a1a1a` | `#f4f4f4` |
| Hairline border | `--hairline` | `#2a2a2a` | `#e2e2e2` |
| Ink | `--ink` | `#ffffff` | `#0f0f0f` |
| Muted ink | `--ink-muted` | `#9a9a9a` | `#5f5f5f` |
| Accent & action | `--primary` | `#dafa9c` | `#0f0f0f` |

- **Typography:** `Reddit Sans` for headings and body copy, `JetBrains Mono` for uppercase eyebrows, badges, and `tabular-nums` metric readouts.
- **Layout:** Flat `1px` hairline cards, pill segmented tracks, solid lime primary actions, and a contextual sticky bottom bar on active workflows.

## Optional Google Drive Sync Setup

Google Drive is completely optional — KineticLog works offline in `localStorage` without an account. To enable account save and cross-device sync:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and enable the **Google Drive API**.
2. Create an **OAuth 2.0 Client ID** (type: **Web application**) and add your app origin (e.g., `https://lksmxer.github.io` or `http://localhost:8080`) under **Authorized JavaScript origins**.
3. Open **Data → Google Drive** in KineticLog, paste your Client ID, save it, and click **Connect Google Drive** (or bake it in at build time with `VITE_GOOGLE_CLIENT_ID`).

Sync uses **Google Identity Services (GIS)** + direct **Drive REST v3** calls with `https://www.googleapis.com/auth/drive.file`, so the app can only see files it creates inside the `KineticLog` folder. OAuth access tokens stay strictly in memory and are never persisted to `localStorage`.

## Formulas

| Quantity | Formula |
| --- | --- |
| Estimated 1RM (Brzycki) | `weight × (36 / (37 − min(reps, 36)))` |
| Set / Exercise Volume | `∑ (weight × reps)` across sets with positive weight and reps |
| Warm-up Ramp | `40% × 10`, `60% × 8`, `80% × 5`, `90% × 3` (rounded to nearest `5`) |
| RIR ↔ RPE | `RPE = 10 − RIR` (clamped: RIR `0–5`, RPE `5–10`) |

## Quick Start

Requires **Node 22+** (or 20+) and **Bun** (for running unit tests).

```bash
# Clone the repository
git clone https://github.com/lksmxer/kinetic-gain-log.git
cd kinetic-gain-log

# Install locked dependencies
npm ci

# Start the local dev server
npm run dev

# Run unit tests (Bun)
npm test

# Type-check, lint, and build production bundle
npm run typecheck
npm run lint
npm run build

# Preview the production build locally
npm run preview
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Vite dev server with HMR |
| `npm test` | Runs unit tests via `bun test` (schema, calculations, analytics, file utils, sync merge, Drive REST client) |
| `npm run typecheck` | Runs `tsc --noEmit` |
| `npm run lint` | Runs ESLint across the repository |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves `dist/` locally |

## Project Structure

```text
kinetic-gain-log/
├─ docs/screenshots/              # README screenshots (2x desktop & mobile)
├─ public/
│  ├─ favicon.svg                 # 3-bar kinetic brand mark
│  ├─ robots.txt
│  └─ zone-os.html                # Bundled ZONE_OS companion calculator
├─ src/
│  ├─ components/
│  │  ├─ ui/                      # Trimmed Radix primitives (checkbox, dialog, slider, toast, toaster)
│  │  ├─ AppShell.tsx             # Sticky pill nav, live timer indicator, Drive badge, theme toggle
│  │  ├─ BottomActionBar.tsx      # Sticky workflow action bar
│  │  ├─ BrandMark.tsx            # 3-bar kinetic SVG mark
│  │  ├─ DriveBrowserDialog.tsx   # Browse & load JSON files from Drive KineticLog folder
│  │  ├─ ExerciseItem.tsx         # Set logger, decimal inputs, linked RIR/RPE, warm-up ramp
│  │  ├─ ImportDialog.tsx         # Validated preview importer (single workout or full vault)
│  │  ├─ MetricCard.tsx           # Tabular numeric KPI card
│  │  └─ SectionHeader.tsx        # Eyebrow + display heading + lead
│  ├─ hooks/
│  │  ├─ use-drive-sync.tsx       # Optional GIS + Drive sync provider & debounced auto-sync
│  │  ├─ use-rest-timer.tsx       # Persistent rest timer, chime, wake lock, notifications
│  │  ├─ use-theme.tsx            # Dark / light theme provider
│  │  └─ use-toast.ts             # Toast state reducer (+ tests)
│  ├─ lib/
│  │  ├─ demoData.ts              # 6-session Push/Pull/Legs sample block
│  │  ├─ googleDrive.ts           # Pure fetch Drive REST v3 + GIS client (+ tests)
│  │  ├─ store.tsx                # localStorage-backed workout store
│  │  ├─ syncMerge.ts             # Deterministic LWW + tombstone vault merge (+ tests)
│  │  └─ utils.ts                 # Class name helper (+ tests)
│  ├─ models/
│  │  └─ workout.ts               # Zod schemas for Workout, Set, Exercise, KineticVault (+ tests)
│  ├─ pages/
│  │  ├─ LogPage.tsx              # Active session logger
│  │  ├─ HistoryPage.tsx          # Streak, 7-day calendar, search & session list
│  │  ├─ TimerPage.tsx            # Rest timer view
│  │  ├─ ProgressPage.tsx         # PRs, Strength LineChart, Volume BarChart, 1RM table
│  │  └─ DataPage.tsx             # Optional Drive sync, unit/theme toggles, backup & import
│  ├─ utils/
│  │  ├─ fileUtils.ts             # safe JSON parsing, workout/vault export & download (+ tests)
│  │  └─ workoutCalculations.ts   # Brzycki 1RM, volume, warm-ups, PRs, streaks, CSV (+ tests)
│  ├─ App.tsx                     # Providers & HashRouter routes
│  ├─ index.css                   # APEX soot/lime tokens, light inversion & type scale
│  └─ main.tsx
├─ .github/workflows/deploy.yml   # GitHub Pages deployment (Node 22)
├─ index.html
├─ package.json
├─ tailwind.config.ts
├─ tsconfig.json
└─ vite.config.ts
```

## Privacy & Storage

- **Local-first** — All workouts, drafts, and preferences stay in this browser's `localStorage` (`kinetic-gain-log-v2`).
- **No backend or tracking** — Zero analytics, cookies, or third-party servers.
- **Safe imports** — Uploaded/pasted JSON is parsed with `secure-json-parse` (stripping `__proto__` / `constructor`) and validated against Zod schemas before updating state.
- **Optional Google Drive** — Never required; if connected, only files inside the app's `KineticLog` folder are accessed via `drive.file`, and access tokens are held in memory only.
