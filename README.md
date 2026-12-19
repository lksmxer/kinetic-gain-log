# KineticLog — Strength & Workout Tracker

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE-MIT)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE-APACHE)
[![Deploy to GitHub Pages](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml)
[![Build Android APK](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml)
[![Latest Release](https://img.shields.io/github/v/release/lksmxer/kinetic-gain-log?color=dafa9c&labelColor=0f0f0f)](https://github.com/lksmxer/kinetic-gain-log/releases)

**Log every set. Track every PR. Sync only if you want.**

A local-first strength and workout tracker built with the visual system of [APEX](https://github.com/lksmxer/apex) (`jum.us.ci`). Track sets, decimal loads, linked RIR/RPE, warm-up ramps, streaks, volume, and estimated 1RM progression directly in your browser, installed PWA, or Android APK — with optional client-side Google Drive backup and cross-device sync.

Live web app: **[lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/)**

![KineticLog landing page](./docs/screenshots/landing.png)

## Screenshots

All screens below show the built-in 6-session demo training block, loaded from **Data → Load demo**.

| Active session logger | History & streak |
| --- | --- |
| ![Active session logger showing Bench Press with 4-step warm-up ramp](./docs/screenshots/log.png) | ![History view showing 3-day streak, 7-day activity calendar, search bar, and logged sessions](./docs/screenshots/history.png) |
| **Rest timer** | **Data & optional Google Drive sync** |
| ![Rest timer with tabular countdown, progress rail, presets, and alert controls](./docs/screenshots/timer.png) | ![Data and Sync view with Google Drive OAuth Client ID setup, origin helper, and local backup controls](./docs/screenshots/data-sync.png) |
| **Strength progress** | **Volume analysis** |
| ![Strength Progress line chart tracking estimated 1RM and top weight over time](./docs/screenshots/progress-strength.png) | ![Volume Analysis bar chart showing total tonnage per exercise](./docs/screenshots/progress-volume.png) |

<p align="center"><img src="./docs/screenshots/mobile.png" width="300" alt="KineticLog mobile workout logger with 5-tab bottom navigation"></p>

## Features

- **Landing page (`/`)** — Editorial dark landing page with interactive session preview, 2×2 feature grid, FAQ accordion, and direct links to the web app and Android APK releases. Installed PWAs and Android APKs bypass the landing page and open straight into `/#/log`.
- **Active session logger (`/#/log`)** — Autosaved draft in `localStorage` with editable title, date, and session notes, quick actions (`New`, `Repeat last`, `Import`, `Export`), and a 4-up live metric summary (Exercises, Sets Done, Session Volume, Top Est. 1RM).
- **Mobile-first ergonomics** — Dedicated fixed 5-tab bottom navigation bar on phones (`Log`, `History`, `Timer`, `Progress`, `Data`), visible `KINETIC` wordmark, `40–44px` touch targets across controls, and zero horizontal clipping down to narrow viewports.
- **Precision set tracking** — Exercise name autocomplete from built-in lifts and your own history, decimal weight input, linked inverse RIR (0–5) ↔ RPE (5–10) sliders, smart set carry-over (new sets inherit the previous weight/reps/effort), per-exercise notes, and a collapsible 4-step warm-up ramp (`40%`, `60%`, `80%`, `90%`).
- **History & streaks (`/#/history`)** — Consecutive training streak counter, responsive 7-day activity grid, live search across workout titles/dates/exercises, reopen, repeat as template, export, and 2-click delete confirmation.
- **Persistent rest timer (`/#/timer`)** — Keeps ticking while you switch tabs, with a compact indicator in navigation and the sticky bottom bar. Includes a progress rail, `-15s`/`+15s` nudges, presets (`00:30`–`05:00`), duration slider (`5–600s`), Web Audio completion chime, vibration, notifications, and best-effort screen wake lock.
- **Progress analytics (`/#/progress`)** — All-time PR metric cards, **Strength Progress** `LineChart` (estimated 1RM and top weight over time per lift), **Volume Analysis** `BarChart` (active session or all sessions), and expandable **One-Rep Max** cards with a `95%`–`70%` training load reference grid.
- **Optional Google Drive sync (`/#/data`)** — Local-first by default; optionally connect your own Google account via least-privilege `drive.file` scope to save and merge `KineticLog/kinetic-log-vault.json` across devices using deterministic last-write-wins + 90-day tombstone conflict resolution.
- **Data portability** — Export/import single workouts (`.txt`/JSON), full library vault backups (`.json`), or RFC-4180 CSV; load the 6-session demo history; switch between `kg` / `lb` and Dark / Light themes.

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
- **Layout:** Flat `1px` hairline cards, pill segmented tracks, solid lime primary actions, desktop pill navigation, mobile fixed 5-tab bottom bar, and contextual sticky action bar.

## Android APK & Automated Releases

Every version bump on `main` (from `package.json`) or pushed `v*` tag automatically triggers [`.github/workflows/android-build.yml`](./.github/workflows/android-build.yml), which:

1. Builds the web app (`npm run build`) and syncs Capacitor (`npx cap sync android`).
2. Compiles a versioned release APK (`kineticlog-v<version>.apk`) stamped with `VERSION_NAME` and `VERSION_CODE`.
3. Uploads the APK artifact and generates a **SLSA build provenance attestation** (`actions/attest-build-provenance`).
4. Automatically creates a GitHub Release with generated notes and attaches the installable APK.

Download builds from the [Releases](https://github.com/lksmxer/kinetic-gain-log/releases) page.

### Signing with your own release keystore (optional)

If no signing secrets are set, Gradle falls back to debug signing so APKs are always directly installable. For permanent production signing across updates, add these repository secrets under **Settings → Secrets and variables → Actions**:

- `KEYSTORE_BASE64` — base64-encoded `.jks` keystore file
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS`
- `KEY_PASSWORD`

Verify any release APK's SLSA provenance with:

```bash
gh attestation verify kineticlog-v2.0.0.apk --repo lksmxer/kinetic-gain-log
```

### Build the APK locally

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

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
git clone https://github.com/lksmxer/kinetic-gain-log.git
cd kinetic-gain-log
npm ci
npm run dev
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
├─ android/                       # Capacitor Android native project
├─ docs/screenshots/              # README screenshots (2x desktop & mobile)
├─ public/
│  ├─ favicon.svg                 # 3-bar kinetic brand mark
│  ├─ manifest.webmanifest        # PWA standalone manifest
│  └─ robots.txt
├─ src/
│  ├─ components/
│  │  ├─ ui/                      # Trimmed Radix primitives (checkbox, dialog, slider, toast, toaster)
│  │  ├─ AppShell.tsx             # Desktop pill nav + mobile 5-tab bottom bar
│  │  ├─ BottomActionBar.tsx      # Contextual sticky action bar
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
│  │  ├─ LandingPage.tsx          # Editorial landing page (bypassed on installed PWA/APK)
│  │  ├─ LogPage.tsx              # Active session logger
│  │  ├─ HistoryPage.tsx          # Streak, 7-day calendar, search & session list
│  │  ├─ TimerPage.tsx            # Rest timer view
│  │  ├─ ProgressPage.tsx         # PRs, Strength LineChart, Volume BarChart, 1RM table
│  │  └─ DataPage.tsx             # Optional Drive sync, unit/theme toggles, backup & import
│  ├─ utils/
│  │  ├─ fileUtils.ts             # Safe JSON parsing, workout/vault export & download (+ tests)
│  │  └─ workoutCalculations.ts   # Brzycki 1RM, volume, warm-ups, PRs, streaks, CSV (+ tests)
│  ├─ App.tsx                     # Providers & HashRouter routes
│  ├─ index.css                   # APEX soot/lime tokens, light inversion & type scale
│  └─ main.tsx
├─ .github/workflows/
│  ├─ android-build.yml           # Automated APK build, SLSA attestation & GitHub Releases
│  └─ deploy.yml                  # GitHub Pages deployment (Node 22)
├─ capacitor.config.ts            # Capacitor Android config
├─ LICENSE                        # Dual-license notice (MIT OR Apache-2.0)
├─ LICENSE-APACHE                 # Apache License 2.0
├─ LICENSE-MIT                    # MIT License
├─ SECURITY.md                    # Vulnerability reporting & security posture
├─ index.html
├─ package.json
├─ tailwind.config.ts
├─ tsconfig.json
└─ vite.config.ts
```

## Security & Privacy

See [SECURITY.md](./SECURITY.md) for vulnerability reporting and security posture.

- **Local-first** — All workouts, drafts, and preferences stay in this browser's `localStorage` (`kinetic-gain-log-v2`).
- **No backend or tracking** — Zero analytics, cookies, or third-party servers.
- **Safe imports** — Uploaded/pasted JSON is parsed with `secure-json-parse` (stripping `__proto__` / `constructor`) and validated against Zod schemas before updating state.
- **Optional Google Drive** — Never required; if connected, only files inside the app's `KineticLog` folder are accessed via `drive.file`, and access tokens are held in memory only.

## License

Dual-licensed under the [Apache License 2.0](./LICENSE-APACHE) and the [MIT License](./LICENSE-MIT), at your option. See [LICENSE](./LICENSE).
