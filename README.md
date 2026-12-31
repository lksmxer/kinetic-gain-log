<div align="center">

# KineticLog

Local-first strength and workout tracker with algorithmic next-session weights, live PR detection, Material You themes, and optional Google Drive sync.

[![Latest Release](https://img.shields.io/github/v/release/lksmxer/kinetic-gain-log?style=flat-square&color=6750a4&labelColor=141218)](https://github.com/lksmxer/kinetic-gain-log/releases)
[![Downloads](https://img.shields.io/github/downloads/lksmxer/kinetic-gain-log/total?style=flat-square&color=4f378b&labelColor=141218)](https://github.com/lksmxer/kinetic-gain-log/releases)
[![CI](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/ci.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/ci.yml)
[![CodeQL](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/codeql.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/codeql.yml)
[![Deploy](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml)
[![Android APK](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml)
[![License](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-6750a4?style=flat-square&labelColor=141218)](./LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-Web%20%7C%20iOS%20PWA%20%7C%20Android-4f378b?style=flat-square&labelColor=141218)](https://lksmxer.github.io/kinetic-gain-log/)

[Live web app](https://lksmxer.github.io/kinetic-gain-log/) · [Android APK](https://github.com/lksmxer/kinetic-gain-log/releases/latest) · [Obtainium](https://apps.obtainium.imranr.dev/redirect.html?r=obtainium%3A%2F%2Fadd%2Fhttps%3A%2F%2Fgithub.com%2Flksmxer%2Fkinetic-gain-log) · [iPhone PWA](#get-it) · [Design](./DESIGN.md) · [Privacy](https://lksmxer.github.io/kinetic-gain-log/privacy.html) · [Security](./SECURITY.md)

<picture>
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/landing-light.png" />
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/landing.png" />
  <img src="./docs/screenshots/landing.png" alt="KineticLog Material You landing page showing interactive session preview and auto-selected progression model" width="100%" />
</picture>

</div>

## Why KineticLog

Most gym apps lock your history behind a subscription or slow cloud login. KineticLog stores workouts directly on your device (`localStorage`), runs completely offline with zero ads or tracking, lets you log sets with one thumb, and computes your next-session load from real working-set history. If you want cross-device sync, connect your own Google Drive with least-privilege `drive.file` access.

## Features

### Training and live feedback

- **Fast one-thumb logging:** `44px` tap targets, inline `+/-` plate-step and rep nudges, direct decimal inputs, single draggable RIR or RPE effort slider (inverse shown alongside), `W` warm-up toggles, and autosaved drafts.
- **405+ exercises and custom lifts:** searchable Material 3 exercise picker sheet across 12 muscle groups plus saved custom exercises.
- **Live PR badges:** working sets automatically flag `Weight PR` or `1RM PR` in real time as soon as they beat your prior logged history.
- **Post-save summary sheet:** saving a workout opens a bottom sheet with total volume and delta vs last session, completed working sets, streak, and any new PRs hit.
- **Exercise history peek:** tap any set's `Prev:` hint to open a compact bottom sheet showing the last 5 sessions and estimated 1RM trend without leaving your active workout.
- **Built-in gym tools:** inline plate calculator per side (kg or lb), warm-up ramp preview (`40/60/80/90%`), pinned workout templates, one-tap `Use target` and `Apply next targets`, and an inline rest timer bar.

### Algorithmic progression

In **Log** and **Progress** (Next Targets), KineticLog inspects your working-set history from local storage, imported JSON files, or Google Drive and selects a progression model per lift. Override the model (`Auto`, `Double`, `Top-Set RIR`, or `Linear`), step size, rep range, target RIR, or pinned load at any time via `Rule`.

| Model | When Auto picks it | Next-load rule |
| --- | --- | --- |
| **Linear** | Early compounds (`<= 3` sessions) with comfortable RIR, or fast recent e1RM gain (`>= 3.5%` with avg RIR `>= 1.5`) | Adds one plate step (`+2` capped at `10%` if avg RIR beats target by `2+`) once working sets hit minimum reps cleanly |
| **Double Progression** | Straight-set hypertrophy, isolations, or sessions logged without RIR | Holds weight and adds 1 rep toward `repRangeMax`; adds weight once all working sets hit `repRangeMax` or beat target RIR by `1+` |
| **Top-Set RIR** | Top set + lighter back-off sets, low-rep compounds (`<= 5` reps with RIR), or slower gains (`< 2.5%`) | Solves target load from the top working set's RIR-adjusted e1RM for target reps and RIR (clamped to `+7.5%` max jump) |

Safeguards keep targets realistic:

- Explicit warm-up sets (`W`) and untagged feeder sets below `72%` of the session top load are excluded from targets, PRs, and working volume.
- Smart lift-type presets assign larger plate steps to lower compounds (`5 kg` / `10 lb` at `>= 60 kg` / `135 lb`), `6–10` reps for dumbbell presses and rows, and smaller steps with `8–12` reps for isolations (toggleable in Settings > Training).
- One rough session holds weight; two consecutive off-target sessions or stalls near failure (`avg RIR <= 0.5`) suggest a `5%` deload. Gaps of `14–27` days hold (or `-5%` if last avg RIR `<= 1.5`), and `28+` days suggest a `10%` ramp-back.

### Progress, history, and customization

- **Progress tabs:** Next Targets, Strength Progress (e1RM and top weight curves), Volume Analysis (tonnage chart + **Weekly Muscle Volume** breakdown toggling `7 days` / `30 days` rolling working sets per muscle group), and One-Rep Max tables (`95%` to `70%`). Mixed `kg` and `lb` workouts convert automatically into your active unit.
- **History:** local-calendar training streak, 7-day activity row, pill search by workout/date/lift, reopen and repeat (preserving warm-up tags), and 2-click delete confirmation.
- **Rest timer:** Google Clock-inspired display with wall-clock accuracy in background tabs, `-15s` / `+15s` nudges, `30s–5m` presets, `5s–600s` slider, completion chime, haptics, notifications, and wake lock.
- **Material You themes:** Dark, Light, and System modes with 4 tonal palettes (`Purple`, `Pixel Blue`, `Sage Green`, `Terracotta`), WCAG AA contrast ratios ([DESIGN.md](./DESIGN.md)), `Plus Jakarta Sans` headings, and `Roboto Flex` body text with tabular numerals.
- **Data ownership:** full JSON vault backup/restore, single-workout export, CSV export, demo block loader, and optional Google Drive sync.

## Screenshots

Every screenshot below shows the built-in 6-session sample block loaded from **Settings > Data > Load demo**.

| Dark mode (Material 3 purple) | Light mode (Material 3 purple) |
| --- | --- |
| ![Dark Material You landing page showing bench press preview and Auto Double Progression badge](./docs/screenshots/landing.png) | ![Light Material You landing page on soft tonal white ground](./docs/screenshots/landing-light.png) |
| **Active logger with live PR badges** | **Mobile logger (390px)** |
| ![Workout logger showing Bench Press target, Prev hint, single effort slider, and live Weight PR badges](./docs/screenshots/log.png) | ![Mobile logger at 390px with live Weight PR badge, Prev history button, thumb steppers, and 5-tab bottom navigation](./docs/screenshots/mobile.png) |
| **Next-workout targets** | **Volume and weekly muscle sets** |
| ![Progress Next Targets tab showing ready-to-progress count, best e1RM, and Bench Press target load](./docs/screenshots/progress-targets.png) | ![Volume Analysis tab showing Working sets by muscle group with 7 days and 30 days toggle](./docs/screenshots/progress-volume.png) |
| **Strength progress** | **History and streak** |
| ![Strength Progress line chart tracking estimated 1RM and top weight by session](./docs/screenshots/progress-strength.png) | ![History view with training streak, 7-day calendar, pill search, and Extended FAB](./docs/screenshots/history.png) |
| **Rest timer** | **Settings hub** |
| ![Material 3 Clock-inspired rest timer using Plus Jakarta Sans countdown and morphing play button](./docs/screenshots/timer.png) | ![Settings hub showing Dark, Light, and System cards plus 4 Material You color palettes](./docs/screenshots/settings.png) |

## Get it

| Platform | How to install | Updates |
| --- | --- | --- |
| **Web / Desktop PWA** | Open [lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/) | Automatic via `sw.js` with one-tap **Reload** toast |
| **iPhone (iOS PWA)** | Safari > Share > **Add to Home Screen** (no App Store) | Automatic via `sw.js` with one-tap **Reload** toast |
| **Android APK** | Download from [GitHub Releases](https://github.com/lksmxer/kinetic-gain-log/releases/latest) | In-app SHA-256 OTA updates (`v3.0.14+`) or [Obtainium](https://apps.obtainium.imranr.dev/redirect.html?r=obtainium%3A%2F%2Fadd%2Fhttps%3A%2F%2Fgithub.com%2Flksmxer%2Fkinetic-gain-log) |

Installed PWAs and Android APKs open straight into **Log**. Navigation uses `MemoryRouter`, so switching tabs updates the view without mutating the browser URL.

## How it works

```mermaid
flowchart LR
  UI["KineticLog UI (React + MemoryRouter)"] <--> Local["localStorage (kinetic-gain-log-v2)"]
  UI <-->|"Optional · drive.file"| Drive["Google Drive (kinetic-log-vault.json)"]
  Pages["GitHub Pages (version.json + web-bundle.zip)"] -->|"SHA-256 OTA check"| APK["Android APK (Capacitor + R8)"]
  Pages -->|"sw.js cache"| PWA["Web & iPhone PWA"]
```

- **Local first:** writes stay on device; drafts debounce writes and flush synchronously on `pagehide` / `visibilitychange`.
- **Conflict-safe Drive sync:** merges workouts, deletion tombstones, per-lift target rules, and settings by latest timestamp (`settingsUpdatedAt` / `updatedAt`), refuses to overwrite corrupted remote JSON, and locks concurrent sync requests.
- **Minimal-permission Android OTA:** keeps Android permissions limited to `INTERNET`. From `v3.0.14` onward, web/UI updates download `web-bundle.zip` from GitHub Pages, verify its SHA-256 against `version.json`, stage it with automatic rollback if boot fails, and prompt **Restart now**. Native `android/` changes fall back to downloading the signed APK.

<details>
<summary><strong>Install on iPhone (iOS PWA)</strong></summary>

iPhone installation requires no App Store download or Apple Developer account.

1. Open [lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/) in Safari on your iPhone.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Launch KineticLog from your Home Screen. It opens directly into **Log** in full-screen standalone mode and caches the app shell via `sw.js` for offline use.

> Safari may clear local web storage if an installed web app goes unopened for about 7 days. Enable optional Google Drive sync or export a JSON backup from **Settings > Data** if you train less often.

</details>

<details>
<summary><strong>Android APK, Play Protect, keystore, and SLSA verification</strong></summary>

Every version bump in `package.json` on `main` triggers [`.github/workflows/android-build.yml`](./.github/workflows/android-build.yml), producing `kineticlog-v<version>.apk` with `debuggable false`, `allowBackup="false"`, `usesCleartextTraffic="false"`, R8 shrinking (`minifyEnabled true`, `shrinkResources true`, `-dontobfuscate`), `INTERNET`-only permission, SLSA build provenance attestation, and automatic GitHub Release publishing.

**Play Protect note:** sideloaded APKs outside Google Play can still trigger an "Unknown developer" / "App wasn't recognized" warning. A persistent release keystore keeps signing consistent for in-place upgrades.

**Persistent release keystore (keep `.jks` out of git):**

```bash
keytool -genkeypair -v -keystore kineticlog-release.jks \
  -alias kineticlog -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 kineticlog-release.jks
```

Store `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD` under repository **Settings > Secrets and variables > Actions**.

**Verify SLSA provenance:**

```bash
gh attestation verify kineticlog-v3.0.18.apk --repo lksmxer/kinetic-gain-log
```

**Build the APK locally:**

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

</details>

<details>
<summary><strong>Optional Google Drive sync and self-hosting setup</strong></summary>

Hosted builds and official APKs include a built-in OAuth Client ID (`VITE_GOOGLE_CLIENT_ID`), so you can sign in with one tap from the top bar, Quick Settings, or **Settings > Cloud Sync**.

To self-host with your own Google Cloud project:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and enable the **Google Drive API**.
2. Under **Google Auth Platform**, set **Audience** to **In production** (otherwise only test accounts can sign in) and link your Privacy Policy URL. If you upload an App logo, verify homepage ownership in Google Search Console.
3. Create an OAuth 2.0 Client ID (**Web application**) and add your origin (e.g. `https://lksmxer.github.io` or `http://localhost:8080`) under **Authorized JavaScript origins**.
4. Add `https://lksmxer.github.io/kinetic-gain-log/auth-callback.html` (or your hosted equivalent) under **Authorized redirect URIs** for mobile browser and Android APK sign-in.
5. Set `VITE_GOOGLE_CLIENT_ID` as a repository variable or build-time env var (or paste it in **Settings > Cloud Sync > Advanced setup**).

Sync uses `https://www.googleapis.com/auth/drive.file`, so KineticLog only accesses files it creates inside the `KineticLog` folder. Short-lived access tokens (~1 hour) and your account display name/email hint are cached in `localStorage` so mobile reloads preserve your session; disconnecting revokes and clears them. Read the [Privacy Policy](./public/privacy.html) ([live page](https://lksmxer.github.io/kinetic-gain-log/privacy.html)).

</details>

<details>
<summary><strong>Local development</strong></summary>

Requires **Node 24** (matches CI workflows) and **Bun** for unit tests.

```bash
git clone https://github.com/lksmxer/kinetic-gain-log.git
cd kinetic-gain-log
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm test` | Run unit tests via `bun test` |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run lint` | Run ESLint across the repo |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Serve `dist/` locally |

</details>

## Security and privacy

See [SECURITY.md](./SECURITY.md) for vulnerability reporting.

- Workouts, drafts, target rules, and settings stay locally in `localStorage` (`kinetic-gain-log-v2`).
- Zero KineticLog backend, cookie banner, or analytics script.
- Imported JSON is parsed with `secure-json-parse` (blocking `__proto__` and `constructor`) and validated with Zod before updating state.
- Google Drive sync is optional, scoped to `drive.file`, and caches the ~1-hour OAuth access token and email hint locally for mobile reload resilience until you disconnect or it expires.

## License

Dual-licensed under the [Apache License 2.0](./LICENSE-APACHE) and the [MIT License](./LICENSE-MIT), at your option. See [LICENSE](./LICENSE).
