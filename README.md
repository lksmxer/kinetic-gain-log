# KineticLog — Strength & Workout Tracker

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE-MIT)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE-APACHE)
[![Deploy to GitHub Pages](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml)
[![Build Android APK](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml)
[![Latest Release](https://img.shields.io/github/v/release/lksmxer/kinetic-gain-log?color=7c3aed&labelColor=08070c)](https://github.com/lksmxer/kinetic-gain-log/releases)

**Train heavy. Track clean. Sync only if you want.**

A local-first strength and workout tracker with an original obsidian-violet (**dark**) and porcelain-violet (**light**) workspace, custom `K` geometric emblem, dedicated Settings hub for both web and mobile, and optional client-side Google Drive backup and cross-device sync.

Live web app: **[lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/)**

![KineticLog dark purple-black landing page](./docs/screenshots/landing.png)

## Screenshots

All app screens below show the built-in 6-session demo training block, loaded from **Settings → Data & Backup → Load demo**.

| Dark theme (purple & black) | Light theme (purple & white) |
| --- | --- |
| ![KineticLog dark purple-black landing page with interactive workout showcase](./docs/screenshots/landing.png) | ![KineticLog light purple-white landing page](./docs/screenshots/landing-light.png) |
| **Active session logger** | **History & streak** |
| ![Active session logger showing Bench Press with 4-step warm-up ramp](./docs/screenshots/log.png) | ![History view showing training streak, 7-day activity grid, search bar, and logged sessions](./docs/screenshots/history.png) |
| **Rest timer** | **Settings hub** |
| ![Rest timer with radial progress ring, tabular countdown, presets, and alert controls](./docs/screenshots/timer.png) | ![Settings menu showing Dark/Light/System purple theme previews, training defaults, and Drive sync](./docs/screenshots/settings.png) |
| **Strength progress** | **Volume analysis** |
| ![Strength Progress line chart tracking estimated 1RM and top weight over time](./docs/screenshots/progress-strength.png) | ![Volume Analysis bar chart showing total tonnage per exercise](./docs/screenshots/progress-volume.png) |

<p align="center"><img src="./docs/screenshots/mobile.png" width="300" alt="KineticLog mobile workout logger with 5-tab bottom navigation"></p>

## Features

- **Landing page (`/`)** — Asymmetric split hero with an interactive workout showcase, 6-card capability grid, quick **Settings** modal trigger in the header and mobile drawer, theme toggle, FAQ accordion, and direct Android APK download links. Installed PWAs and Android APKs bypass the landing page and open straight into `/#/log`.
- **Dedicated Settings menu (Web & App)** — Quick Settings sheet from the website header plus the full **Settings** hub (`/#/settings`, aliased from `/#/data`) with category tabs:
  - **Appearance** — Dark (purple & black), Light (purple & white), or System with live miniature preview cards.
  - **Training & Timer** — Weight unit (`kg` / `lb`), warm-up plate rounding (`2.5` / `5`), default rest timer duration (`15–300s` slider & presets), auto-start timer on set completion, Web Audio completion chime, haptic vibration, and browser notification alerts.
  - **Cloud Sync** — Optional Google Drive OAuth Client ID setup, origin helper, auto-sync toggle, merge/push/pull overrides, and Drive folder browser.
  - **Data & Backup** — Vault stats, export/import (`.txt`, `.json`, `.csv`), demo data loader, and 2-click clear confirmation.
  - **About** — App version, runtime platform (`Web App`, `Installed PWA`, or `Android APK`), GitHub Releases link, licensing, and Play Protect transparency note.
- **Active session logger (`/#/log`)** — Autosaved draft in `localStorage` with editable title, date, and session notes, quick actions (`New`, `Repeat last`, `Import`, `Export`), and 4 live KPI cards (Exercises, Sets Done, Session Volume, Top Est. 1RM).
- **Precision set tracking** — Exercise autocomplete from built-in lifts and your own history, decimal loads, linked inverse RIR (`0–5`) ↔ RPE (`5–10`) sliders, smart set carry-over, per-exercise notes, and a collapsible 4-step warm-up ramp (`40%`, `60%`, `80%`, `90%`) rounded to your configured increment.
- **Mobile-first navigation** — Fixed 5-tab bottom navigation bar (`Log`, `History`, `Timer`, `Progress`, `Settings`), active timer chip, Drive status dot, `40–44px` touch targets, and zero horizontal clipping down to narrow phone widths.
- **History & streaks (`/#/history`)** — Consecutive training streak counter, responsive 7-day activity grid, live search across workout titles/dates/exercises, reopen, repeat as template, export, and 2-click delete confirmation.
- **Persistent rest timer (`/#/timer`)** — Keeps ticking across tabs with a radial SVG progress dial, `-15s`/`+15s` nudges, presets (`00:30`–`05:00`), duration slider (`5–600s`), Web Audio chime, haptics, notifications, and best-effort screen wake lock.
- **Progress analytics (`/#/progress`)** — All-time PR metric cards, **Strength Progress** `LineChart` (estimated 1RM and top weight over time), **Volume Analysis** `BarChart` (active session or all sessions), and expandable **One-Rep Max** cards with a `95%`–`70%` load reference grid.

## Design System

KineticLog uses its own custom **Obsidian-Violet (Dark)** and **Porcelain-Violet (Light)** visual system defined in [src/index.css](./src/index.css) and [tailwind.config.ts](./tailwind.config.ts).

| Role | Token | Dark (default) | Light |
| --- | --- | --- | --- |
| Ground | `--canvas` | `#08070c` | `#ffffff` |
| Surface | `--surface-track` | `#110f1a` | `#f6f4fc` |
| Hairline border | `--hairline` | `#27213b` | `#e4ddf5` |
| Primary action | `--primary` | `#7c3aed` | `#6d28d9` |
| Accent text (WCAG AA+) | `--primary-bright` | `#c084fc` | `#6d28d9` |
| Primary ink | `--ink` | `#f8f7fc` | `#110c1c` |
| Muted ink | `--ink-muted` | `#9d95b5` | `#5c5275` |

- **Typography:** `Space Grotesk` for display headings and card titles, `Plus Jakarta Sans` for UI and body copy, and `JetBrains Mono` for uppercase labels, badges, and `tabular-nums` metric readouts.
- **Iconography:** Original geometric `K` barbell-pillar & kinetic chevron monogram across `public/favicon.svg`, PWA icons (`public/icons/`), Android adaptive launcher vectors, all raster `mipmap-*` densities, and obsidian-violet Android splash screens.

## Android APK, Automated Releases & Google Play Protect

Every version bump on `main` (from `package.json`) or pushed `v*` tag automatically triggers [`.github/workflows/android-build.yml`](./.github/workflows/android-build.yml), which:

1. Builds the web app (`npm run build`) and syncs Capacitor (`npx cap sync android`).
2. Compiles a versioned release APK (`kineticlog-v<version>.apk`) stamped with `VERSION_NAME` and `VERSION_CODE`, with `debuggable false`, `allowBackup="false"`, `usesCleartextTraffic="false"`, R8 shrinking (`minifyEnabled true` + `shrinkResources true` with `-dontobfuscate` for transparent class names), and minimal `INTERNET` permission only.
3. Uploads the APK artifact and generates a **SLSA build provenance attestation** (`actions/attest-build-provenance`).
4. Automatically creates a GitHub Release with generated notes and attaches the installable APK.

Download builds from the [Releases](https://github.com/lksmxer/kinetic-gain-log/releases) page.

### About Google Play Protect warnings

Android APKs downloaded directly from GitHub Releases (outside the Google Play Store) may still trigger an informational **Google Play Protect** prompt ("Unknown developer" / "App wasn't recognized"). Hardening the manifest and enabling R8 shrinking removes avoidable heuristics, and signing with a permanent developer keystore establishes consistent identity and enables in-place upgrades — however, full automatic Play Protect clearance only applies to apps distributed through **Google Play / Play App Signing**.

### Configure a persistent release keystore (recommended)

Generate a keystore locally (never commit the `.jks` file to git):

```bash
keytool -genkeypair -v -keystore kineticlog-release.jks \
  -alias kineticlog -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 kineticlog-release.jks
```

Then add these repository secrets under **Settings → Secrets and variables → Actions**:

- `KEYSTORE_BASE64` — base64 output of `kineticlog-release.jks`
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS` (e.g. `kineticlog`)
- `KEY_PASSWORD`

When unset, CI logs an informational notice and falls back to debug signing so APKs remain immediately installable.

Verify any release APK's SLSA provenance with:

```bash
gh attestation verify kineticlog-v2.1.0.apk --repo lksmxer/kinetic-gain-log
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
3. Open **Settings → Cloud Sync** in KineticLog, paste your Client ID, save it, and click **Connect Google Drive** (or bake it in at build time with `VITE_GOOGLE_CLIENT_ID`).

Sync uses **Google Identity Services (GIS)** + direct **Drive REST v3** calls with `https://www.googleapis.com/auth/drive.file`, so the app can only see files it creates inside the `KineticLog` folder. OAuth access tokens stay strictly in memory and are never persisted to `localStorage`.

## Formulas

| Quantity | Formula |
| --- | --- |
| Estimated 1RM (Brzycki) | `weight × (36 / (37 − min(reps, 36)))` |
| Set / Exercise Volume | `∑ (weight × reps)` across sets with positive weight and reps |
| Warm-up Ramp | `40% × 10`, `60% × 8`, `80% × 5`, `90% × 3` (rounded to `5` by default or `2.5` in Settings) |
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
├─ android/                       # Capacitor Android native project (hardened manifest, R8, adaptive icon & splashes)
├─ docs/screenshots/              # README screenshots (2x desktop dark/light & mobile)
├─ public/
│  ├─ icons/                      # PWA icons (192, 512, maskable 512, apple-touch-icon)
│  ├─ favicon.svg                 # KineticLog geometric K emblem
│  ├─ manifest.webmanifest        # PWA standalone manifest
│  └─ robots.txt
├─ src/
│  ├─ components/
│  │  ├─ ui/                      # Trimmed Radix primitives (checkbox, dialog, slider, toast, toaster)
│  │  ├─ AppShell.tsx             # Centered workspace dock + Settings button + mobile 5-tab bar
│  │  ├─ BottomActionBar.tsx      # Contextual sticky action bar
│  │  ├─ BrandMark.tsx            # KineticLog geometric K SVG badge & mark
│  │  ├─ DriveBrowserDialog.tsx   # Browse & load JSON files from Drive KineticLog folder
│  │  ├─ ExerciseItem.tsx         # Set logger, decimal inputs, linked RIR/RPE, configurable warm-up ramp
│  │  ├─ ImportDialog.tsx         # Validated preview importer (single workout or full vault)
│  │  ├─ MetricCard.tsx           # Tabular numeric KPI card
│  │  ├─ SectionHeader.tsx        # Left-aligned section header with action slot
│  │  └─ SettingsSheet.tsx        # Quick Settings modal for the website header & drawer
│  ├─ hooks/
│  │  ├─ use-drive-sync.tsx       # Optional GIS + Drive sync provider & debounced auto-sync
│  │  ├─ use-rest-timer.tsx       # Persistent rest timer bound to Settings defaults
│  │  ├─ use-theme.tsx            # Dark / light / system theme provider
│  │  └─ use-toast.ts             # Toast state reducer (+ tests)
│  ├─ lib/
│  │  ├─ demoData.ts              # 6-session Push/Pull/Legs sample block
│  │  ├─ googleDrive.ts           # Pure fetch Drive REST v3 + GIS client (+ tests)
│  │  ├─ store.tsx                # localStorage-backed workout & settings store
│  │  ├─ syncMerge.ts             # Deterministic LWW + tombstone vault merge (+ tests)
│  │  └─ utils.ts                 # Class name helper (+ tests)
│  ├─ models/
│  │  └─ workout.ts               # Zod schemas for Workout, Set, Exercise, AppSettings, KineticVault (+ tests)
│  ├─ pages/
│  │  ├─ LandingPage.tsx          # Split-hero landing page with interactive showcase & Settings modal
│  │  ├─ LogPage.tsx              # Active session logger
│  │  ├─ HistoryPage.tsx          # Streak, 7-day grid, search & session list
│  │  ├─ TimerPage.tsx            # Rest timer with radial progress ring
│  │  ├─ ProgressPage.tsx         # PRs, Strength LineChart, Volume BarChart, 1RM table
│  │  └─ SettingsPage.tsx         # Full Settings hub (Appearance, Training, Sync, Backup, About)
│  ├─ utils/
│  │  ├─ fileUtils.ts             # Safe JSON parsing, workout/vault export & download (+ tests)
│  │  └─ workoutCalculations.ts   # Brzycki 1RM, volume, warm-ups, PRs, streaks, CSV (+ tests)
│  ├─ App.tsx                     # Providers & HashRouter routes (/settings, /data alias)
│  ├─ index.css                   # Obsidian-Violet & Porcelain-Violet tokens and type scale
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

- **Local-first** — All workouts, drafts, and settings stay in this browser's `localStorage` (`kinetic-gain-log-v2`).
- **No backend or tracking** — Zero analytics, cookies, or third-party servers.
- **Safe imports** — Uploaded/pasted JSON is parsed with `secure-json-parse` (stripping `__proto__` / `constructor`) and validated against Zod schemas before updating state.
- **Optional Google Drive** — Never required; if connected, only files inside the app's `KineticLog` folder are accessed via `drive.file`, and access tokens are held in memory only.

## License

Dual-licensed under the [Apache License 2.0](./LICENSE-APACHE) and the [MIT License](./LICENSE-MIT), at your option. See [LICENSE](./LICENSE).
