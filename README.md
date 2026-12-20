# KineticLog

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE-MIT)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE-APACHE)
[![Deploy to GitHub Pages](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml)
[![Build Android APK](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml)
[![Latest Release](https://img.shields.io/github/v/release/lksmxer/kinetic-gain-log?color=7c3aed&labelColor=08070c)](https://github.com/lksmxer/kinetic-gain-log/releases)

KineticLog is a local-first strength and workout tracker for the browser, installed PWAs, and Android. It stores your sessions on your device, calculates what weight to load on the bar next time using double progression and RIR autoregulation, and optionally syncs workouts and progression rules through your own Google Drive.

Live web app: [lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/)

![KineticLog dark theme landing page with interactive session preview](./docs/screenshots/landing.png)

## Screenshots

Every app screenshot below shows the built-in 6-session sample block loaded from Settings > Data > Load demo.

| Dark theme (purple and black) | Light theme (purple and white) |
| --- | --- |
| ![Dark theme landing page showing bench press preview and next target weight](./docs/screenshots/landing.png) | ![Light theme landing page with purple accents on white ground](./docs/screenshots/landing-light.png) |
| **Next-workout weight targets** | **Active session logger** |
| ![Progress Next Targets tab listing recommended weights, deltas, and reasons per lift](./docs/screenshots/progress-targets.png) | ![Active session logger showing the next-workout target strip and warm-up ramp](./docs/screenshots/log.png) |
| **History and streak** | **Rest timer** |
| ![History view showing training streak, 7-day activity row, and logged sessions](./docs/screenshots/history.png) | ![Rest timer with progress bar, countdown readout, play/pause button, and presets](./docs/screenshots/timer.png) |
| **Strength progress** | **Volume analysis** |
| ![Strength Progress line chart tracking estimated 1RM and top weight by session](./docs/screenshots/progress-strength.png) | ![Volume Analysis bar chart showing total tonnage lifted per exercise](./docs/screenshots/progress-volume.png) |
| **Settings hub** | **Mobile logger (390px)** |
| ![Settings hub showing theme swatches, weight progression defaults, and Drive sync](./docs/screenshots/settings.png) | ![Mobile workout logger with next-workout target strip and 5-tab bottom navigation](./docs/screenshots/mobile.png) |

## Next-workout weight progression

When you open an exercise in the Log tab or visit Progress > Next Targets, KineticLog inspects your logged history for that lift (from local storage, imported JSON files, or synced Google Drive vaults) and recommends a target load for the next session.

| Outcome | When it triggers | Recommendation |
| --- | --- | --- |
| Increase weight | All working sets hit the top of your rep range (default 5 to 8 reps) at avg RIR >= 0.5, or avg RIR beats your target RIR by 1 or more | Add one step (default 2.5 kg or 5 lb; two steps capped at 10% if avg RIR beats target by 2 or more) and reset to the minimum reps |
| Hold and add reps | Working sets land inside the rep range without meeting the increase threshold | Keep the same weight and aim for one more rep than the lowest set |
| Deload | Top set drops below the minimum reps, or two consecutive sessions stall at the same weight with avg RIR <= 0.5 | Drop 5% (at least one step) and rebuild from the minimum reps |
| Pinned custom weight | You enter a manual weight inside the lift's Rule editor | Use your pinned load until you clear it |

You can change the global step size, rep range, and target RIR in Settings > Training, or override any individual lift with the Rule button in Log or Progress. Custom rules save in `localStorage` and travel inside both local `.json` vault exports and Google Drive sync (`KineticLog/kinetic-log-vault.json`). Clicking "Start session with targets" in Progress > Next Targets creates a draft pre-loaded with 3 sets per chosen exercise at the recommended weights.

## Features

- Log active sessions in `/#/log` with autosaved drafts, decimal loads, linked inverse RIR (0 to 5) and RPE (5 to 10) sliders, exercise autocomplete, per-exercise notes, one-tap "Use target" and "Apply next targets" buttons, and a collapsible 4-step warm-up ramp (40%, 60%, 80%, 90%) based on either your top logged set or your target load.
- Review past sessions in `/#/history` with a local-calendar training streak, a 7-day activity row, live search across workout names, dates, and lifts, reopen and repeat actions, and 2-click delete confirmation.
- Keep resting on schedule in `/#/timer` with a timer that ticks across tabs, `-15s` and `+15s` controls, presets from 30s to 5 minutes, a 5s to 600s slider, Web Audio completion chime, haptic vibration, browser notifications, and best-effort screen wake lock.
- Track progress in `/#/progress` across four tabs: Next Targets, Strength Progress (estimated 1RM and top weight line chart), Volume Analysis (session or all-time bar chart), and One-Rep Max (expandable 95% to 70% load tables).
- Adjust preferences in the Quick Settings dialog on the landing page or in `/#/settings` (also reachable via `/#/data`), covering Dark, Light, and System themes, kg or lb units, warm-up rounding (2.5 or 5), progression defaults, rest timer settings, JSON/TXT/CSV export and import, demo data loading, and optional Google Drive sync.
- Run as a website, installable PWA, or Android APK; installed PWAs and APKs skip the landing page and open directly to `/#/log`.

## Design direction

Full tokens, WCAG AA contrast checks, radius rules, and layout decisions are recorded in [DESIGN.md](./DESIGN.md). The dark theme (`#08070c` ground, `#7c3aed` primary) and light theme (`#ffffff` ground, `#6d28d9` primary) use Material You tonal surfaces, `Reddit Sans` for prose and headings, and `JetBrains Mono` strictly for tabular numbers, dates, and compact metadata. The custom geometric `K` emblem appears across the web favicon, PWA icons, Android adaptive launcher icons, and splash screens.

## Android APK and automated releases

Every version bump in `package.json` on `main` (or pushed `v*` tag) triggers [`.github/workflows/android-build.yml`](./.github/workflows/android-build.yml). The workflow builds the web bundle, syncs Capacitor, compiles a versioned release APK (`kineticlog-v<version>.apk`) with `debuggable false`, `allowBackup="false"`, `usesCleartextTraffic="false"`, R8 shrinking (`minifyEnabled true` and `shrinkResources true` with `-dontobfuscate`), and only the `INTERNET` permission. It attaches a SLSA build provenance attestation and publishes a GitHub Release automatically.

Download builds from [GitHub Releases](https://github.com/lksmxer/kinetic-gain-log/releases).

### Google Play Protect notes

APKs installed directly from GitHub Releases can still show a Play Protect warning ("Unknown developer" or "App wasn't recognized") because they are distributed outside Google Play. Manifest hardening and R8 shrinking cut down avoidable flags, and signing with a persistent release keystore enables consistent developer identity and in-place upgrades, but automatic Play Protect clearance only applies to apps shipped through Google Play / Play App Signing.

### Configuring a persistent release keystore

Generate a keystore locally and keep the `.jks` file out of git:

```bash
keytool -genkeypair -v -keystore kineticlog-release.jks \
  -alias kineticlog -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 kineticlog-release.jks
```

Add four repository secrets under Settings > Secrets and variables > Actions: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD`. Without those secrets, CI falls back to debug signing so release APKs remain installable.

Verify a downloaded APK's SLSA provenance:

```bash
gh attestation verify kineticlog-v2.3.0.apk --repo lksmxer/kinetic-gain-log
```

### Building the APK locally

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

## Optional Google Drive sync setup

KineticLog works completely offline without an account. To sync workouts, deletion tombstones, and weight target rules across devices through your own Google Drive:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and enable the Google Drive API.
2. Create an OAuth 2.0 Client ID (type: Web application) and add your web origin (for example `https://lksmxer.github.io` or `http://localhost:8080`) under Authorized JavaScript origins.
3. For the Android APK, keep `https://lksmxer.github.io` as your Authorized JavaScript origin and do not add `https://localhost`. The APK opens sign-in in your system browser on the hosted origin (`/#/auth-callback`) and returns the token through the `com.lksmxer.kineticlog://oauth` deep link. If you self-host the web app, change `HOSTED_APP_URL` in `src/lib/nativeOAuth.ts` and `HOSTED_OAUTH_ORIGIN` in `src/pages/SettingsPage.tsx`.
4. Open Settings > Cloud Sync, paste your Client ID, save it, and click Connect Google Drive (or set `VITE_GOOGLE_CLIENT_ID` at build time).

Sync uses Google Identity Services and Drive REST v3 with `https://www.googleapis.com/auth/drive.file`, so the app only reads and writes files it creates inside the `KineticLog` folder. Access tokens stay in memory only and are never stored in `localStorage`.

## Formulas

| Quantity | Formula |
| --- | --- |
| Estimated 1RM (Brzycki) | `weight * (36 / (37 - min(reps, 36)))` |
| Set and exercise volume | `sum(weight * reps)` across positive weight and rep sets |
| Warm-up ramp | `40% x 10`, `60% x 8`, `80% x 5`, `90% x 3` rounded to `5` (or `2.5` in Settings) |
| RIR and RPE | `RPE = 10 - RIR` (clamped to RIR `0 to 5`, RPE `5 to 10`) |
| Next weight step | Double progression + RIR autoregulation implemented in `src/utils/progressionEngine.ts` |

## Local development

Requires Node 22+ (or 20+) and Bun for unit tests.

```bash
git clone https://github.com/lksmxer/kinetic-gain-log.git
cd kinetic-gain-log
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server with hot reload |
| `npm test` | Run unit tests via `bun test` |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run lint` | Run ESLint across the repo |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Serve `dist/` locally |

## Project structure

```text
kinetic-gain-log/
├─ android/                       # Capacitor Android project (hardened manifest, R8, icons, deep-link filter)
├─ docs/screenshots/              # 2x README screenshots (desktop dark/light and mobile)
├─ public/
│  ├─ icons/                      # PWA icons (192, 512, maskable 512, apple-touch-icon)
│  ├─ favicon.svg                 # Geometric K emblem
│  ├─ manifest.webmanifest        # PWA manifest
│  └─ robots.txt
├─ src/
│  ├─ components/
│  │  ├─ ui/                      # Radix primitives (checkbox, dialog, slider, toast, toaster)
│  │  ├─ AppShell.tsx             # Header nav, skip link, and 5-tab mobile bar
│  │  ├─ BottomActionBar.tsx      # Sticky contextual action bar (solid surface)
│  │  ├─ BrandMark.tsx            # Geometric K SVG emblem
│  │  ├─ DriveBrowserDialog.tsx   # Browse, open, save, and merge Drive JSON files
│  │  ├─ ExerciseItem.tsx         # Set logger, target strip, inline rule editor, warm-up ramp
│  │  ├─ ImportDialog.tsx         # Validated preview importer for workouts and vaults
│  │  ├─ MetricCard.tsx           # Tonal KPI card
│  │  ├─ SectionHeader.tsx        # Centered eyebrow, heading, and lead
│  │  └─ SettingsSheet.tsx        # Quick Settings modal for the landing page
│  ├─ hooks/
│  │  ├─ use-drive-sync.tsx       # Optional GIS + Drive sync provider and auto-sync
│  │  ├─ use-rest-timer.tsx       # Persistent rest timer bound to Settings defaults
│  │  ├─ use-theme.tsx            # Dark, light, and system theme provider
│  │  └─ use-toast.ts             # Toast state reducer (+ tests)
│  ├─ lib/
│  │  ├─ demoData.ts              # 6-session Push/Pull/Legs sample block
│  │  ├─ googleDrive.ts           # Drive REST v3 + GIS client (+ tests)
│  │  ├─ nativeOAuth.ts           # Android system-browser OAuth bridge (+ tests)
│  │  ├─ store.tsx                # localStorage store for workouts, targets, and settings
│  │  ├─ syncMerge.ts             # LWW + tombstone merge for workouts and target rules (+ tests)
│  │  └─ utils.ts                 # Class name helper (+ tests)
│  ├─ models/
│  │  └─ workout.ts               # Zod schemas for Workout, ExerciseTarget, AppSettings, KineticVault (+ tests)
│  ├─ pages/
│  │  ├─ AuthCallbackPage.tsx     # Hosted-origin Google OAuth bridge for Android APK
│  │  ├─ LandingPage.tsx          # Editorial landing page with interactive session preview
│  │  ├─ LogPage.tsx              # Active session logger with Apply next targets
│  │  ├─ HistoryPage.tsx          # Streak, 7-day calendar, search, and session list
│  │  ├─ TimerPage.tsx            # Rest timer with progress track and presets
│  │  ├─ ProgressPage.tsx         # Next Targets, Strength, Volume, and 1RM tabs
│  │  └─ SettingsPage.tsx         # Preferences, progression defaults, sync, backups, and APK info
│  ├─ utils/
│  │  ├─ fileUtils.ts             # Safe JSON parsing and file export (+ tests)
│  │  ├─ progressionEngine.ts     # Double progression + RIR target recommendations (+ tests)
│  │  └─ workoutCalculations.ts   # Brzycki 1RM, volume, warm-ups, PRs, streaks, CSV (+ tests)
│  ├─ App.tsx                     # Providers and HashRouter routes
│  ├─ index.css                   # Material You tokens, base cursor layer, skip link, type scale
│  └─ main.tsx
├─ .github/workflows/
│  ├─ android-build.yml           # APK build, SLSA attestation, and GitHub Releases
│  └─ deploy.yml                  # GitHub Pages workflow
├─ DESIGN.md                      # Design direction, contrast checks, and visual rules
├─ capacitor.config.ts
├─ LICENSE
├─ LICENSE-APACHE
├─ LICENSE-MIT
├─ SECURITY.md
├─ index.html
├─ package.json
├─ tailwind.config.ts
├─ tsconfig.json
└─ vite.config.ts
```

## Security and privacy

See [SECURITY.md](./SECURITY.md) for vulnerability reporting details.

- Workouts, drafts, target rules, and settings live locally in `localStorage` (`kinetic-gain-log-v2`).
- There is no KineticLog backend, cookie banner, or analytics script.
- Imported JSON is parsed with `secure-json-parse` (stripping `__proto__` and `constructor`) and validated with Zod before updating state.
- Google Drive sync is optional, restricted to `drive.file` inside the `KineticLog` folder, and keeps OAuth access tokens strictly in memory.

## License

Dual-licensed under the [Apache License 2.0](./LICENSE-APACHE) and the [MIT License](./LICENSE-MIT), at your option. See [LICENSE](./LICENSE).
