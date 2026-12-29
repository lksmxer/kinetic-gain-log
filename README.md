# KineticLog

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE-MIT)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE-APACHE)
[![CI](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/ci.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/ci.yml)
[![CodeQL](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/codeql.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/codeql.yml)
[![Deploy to GitHub Pages](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/deploy.yml)
[![Build Android APK](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml/badge.svg)](https://github.com/lksmxer/kinetic-gain-log/actions/workflows/android-build.yml)
[![Latest Release](https://img.shields.io/github/v/release/lksmxer/kinetic-gain-log?color=6750a4&labelColor=141218)](https://github.com/lksmxer/kinetic-gain-log/releases)
[![Downloads](https://img.shields.io/github/downloads/lksmxer/kinetic-gain-log/total?color=4f378b&labelColor=141218)](https://github.com/lksmxer/kinetic-gain-log/releases)
[![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20iOS%20PWA%20%7C%20Android-6750a4?labelColor=141218)](https://lksmxer.github.io/kinetic-gain-log/)

KineticLog is a local-first strength and workout tracker for the browser, installed PWAs, and Android. Built with Google Material You tonal surfaces and clean humanist typography (`Plus Jakarta Sans` and `Roboto Flex`), it logs sets fast with one thumb, selects a progression model per lift to recommend next-workout weights, and optionally syncs workouts and target rules through your own Google Drive.

Live web app: [lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/)

![KineticLog dark Material You landing page showing interactive session preview and auto-selected model](./docs/screenshots/landing.png)

## Screenshots

Every app screenshot below shows the built-in 6-session sample block loaded from Settings > Data > Load demo.

| Dark mode (Material 3 purple) | Light mode (Material 3 purple) |
| --- | --- |
| ![Dark Material You landing page showing bench press preview and Auto Double Progression badge](./docs/screenshots/landing.png) | ![Light Material You landing page on soft tonal white ground](./docs/screenshots/landing-light.png) |
| **Next-workout targets** | **Active session logger** |
| ![Progress Next Targets tab showing algorithmic model badges, excluded warm-ups, and target loads](./docs/screenshots/progress-targets.png) | ![Workout logger with searchable exercise picker button, single effort slider, plus/minus steppers, warm-up toggle, and inline timer](./docs/screenshots/log.png) |
| **History and streak** | **Rest timer** |
| ![History view with training streak, 7-day calendar, pill search, and Extended FAB](./docs/screenshots/history.png) | ![Material 3 Clock-inspired rest timer using Plus Jakarta Sans countdown and morphing play button](./docs/screenshots/timer.png) |
| **Strength progress** | **Volume analysis** |
| ![Strength Progress line chart tracking estimated 1RM and top weight by session](./docs/screenshots/progress-strength.png) | ![Volume Analysis bar chart showing working tonnage lifted per exercise](./docs/screenshots/progress-volume.png) |
| **Settings hub** | **Mobile logger (390px)** |
| ![Settings hub showing Dark/Light/System cards, 4 Material You color themes, effort scale toggle, and smart lift presets](./docs/screenshots/settings.png) | ![Mobile logger at 390px with thumb steppers, single effort slider, W warm-up toggle, and 5-tab M3 bottom navigation](./docs/screenshots/mobile.png) |

## Algorithmic next-workout weight progression

In **Log** and **Progress** (Next Targets), KineticLog inspects your working-set history from local storage, imported JSON files, or Google Drive and selects the progression model that fits each lift. You can override the model (`Auto`, `Double`, `Top-Set RIR`, or `Linear`), step size, rep range, target RIR, or pinned load per exercise using the `Rule` button.

| Model | When Auto picks it | How it chooses the next weight |
| --- | --- | --- |
| Linear | Early-stage compound lifts (3 or fewer sessions) with comfortable RIR, or fast recent e1RM gain (`>= 3.5%` with avg RIR `>= 1.5`) | Adds one plate step (`+2` steps capped at 10% if avg RIR beats target by 2 or more) once working sets hit the minimum reps cleanly |
| Double Progression | Straight-set hypertrophy, isolations, or sessions without RIR logged | Holds load and adds 1 rep toward the top of the range; adds weight when all working sets hit `repRangeMax` or beat target RIR by 1+ |
| Top-Set RIR | Sessions mixing a top set with lighter back-off sets, low-rep compound strength work (`<= 5` reps with RIR), or slower intermediate gains (`< 2.5%` over recent sessions) | Computes RIR-adjusted estimated 1RM from the top working set and solves the load needed for target reps and target RIR (clamped to `+7.5%` max jump) |

Built-in safeguards keep recommendations realistic:

- Explicit warm-up sets (`W` toggle) and untagged light feeder sets below `72%` of the session top load are automatically excluded from target math, PRs, and working volume.
- Smart lift-type presets assign larger plate steps to lower compounds (`5 kg` / `10 lb` when `>= 60 kg` / `135 lb`), `6 to 10` reps for dumbbell presses and rows, and smaller steps with `8 to 12` reps for isolations (`1 to 2 kg` / `2.5 to 5 lb`). Toggle smart presets off in Settings > Training to use fallback globals strictly.
- One rough session below minimum reps holds your weight instead of forcing an early deload; two consecutive off-target sessions or two stalls near failure (`avg RIR <= 0.5`) suggest a `5%` deload.
- Gaps of 14 to 27 days hold weight (or drop `5%` if last avg RIR was `<= 1.5`), and gaps of 28+ days suggest a `10%` ramp-back drop.

## Features

- **Log:** searchable Material 3 exercise picker sheet (400+ built-in exercises across 12 muscle groups plus saved custom exercises), autosaved drafts, `W` warm-up set toggles, inline `+/-` plate-step and rep nudge buttons, direct decimal/numeric inputs, a single draggable RIR or RPE effort slider (chosen in Settings, paired inverse shown quietly), compact collapsed summaries for finished lifts, warm-up ramp preview (40/60/80/90%), one-tap `Use target` and `Apply next targets`, and an inline rest timer bar when counting down.
- **History:** local-calendar training streak, 7-day activity row, pill search across names/dates/lifts, reopen and repeat actions (preserving warm-up tags), and 2-click delete confirmation.
- **Timer:** Google Clock-inspired display that keeps ticking across tabs, `-15s` and `+15s` controls, presets from 30s to 5 minutes, 5s to 600s slider, completion chime, haptic vibration, notifications, and best-effort wake lock.
- **Progress:** Next Targets (default), Strength Progress (estimated 1RM and top weight), Volume Analysis (working tonnage), and One-Rep Max (expandable 95% to 70% load tables).
- **Settings** (and Quick Settings on the landing page): Dark/Light/System modes, 4 Material You color themes (`Purple`, `Pixel Blue`, `Sage Green`, `Terracotta`), kg or lb units, `RIR` or `RPE` slider scale, warm-up rounding (2.5 or 5), smart lift-type presets, fallback progression rules, JSON/CSV export and import, demo data, and optional Google Drive sync.
- Run as a website, installable PWA, or Android APK; installed PWAs and APKs open directly into **Log**. Navigation uses `MemoryRouter`, so switching tabs updates the view without changing the browser URL.

## Design direction

Tokens, verified WCAG AA contrast ratios across all 8 Material 3 theme variants, borderless tonal elevation rules, radius ladder, and mobile ergonomics details are recorded in [DESIGN.md](./DESIGN.md). `Plus Jakarta Sans` handles display, headings, and countdowns while `Roboto Flex` handles UI text and tabular numerals.

## Install on iPhone (iOS PWA)

iPhone installation requires no App Store download or Apple Developer account.

1. Open [lksmxer.github.io/kinetic-gain-log](https://lksmxer.github.io/kinetic-gain-log/) in Safari on your iPhone.
2. Tap Share, then Add to Home Screen, then Add.
3. Open KineticLog from your Home Screen. It launches directly into **Log** in full-screen standalone mode and caches the app shell via `sw.js` so it opens offline.

Safari may clear local web storage if an installed web app goes unopened for about 7 days. Turn on optional Google Drive sync or export a JSON backup from Settings > Data if you train less often.

## Android APK and automated releases

Every version bump in `package.json` on `main` (or pushed `v*` tag) triggers [`.github/workflows/android-build.yml`](./.github/workflows/android-build.yml). The workflow compiles a versioned release APK (`kineticlog-v<version>.apk`) with `debuggable false`, `allowBackup="false"`, `usesCleartextTraffic="false"`, R8 shrinking (`minifyEnabled true` and `shrinkResources true` with `-dontobfuscate`), minimal `INTERNET` permission, SLSA build provenance attestation, and automatic GitHub Release publishing.

Download builds from [GitHub Releases](https://github.com/lksmxer/kinetic-gain-log/releases), or track releases automatically with [Obtainium](https://apps.obtainium.imranr.dev/redirect.html?r=obtainium%3A%2F%2Fadd%2Fhttps%3A%2F%2Fgithub.com%2Flksmxer%2Fkinetic-gain-log) (zero Play Store account needed).

From `v3.0.14` onward, UI and JS updates download directly inside the Android app from GitHub Pages (`version.json` + SHA-256 verified `web-bundle.zip`) with a live progress bar, automatic rollback on boot failure, and a user-confirmed **Restart now** prompt. Only native `android/` changes require installing a new APK, keeping Android permissions limited to `INTERNET`.

### Google Play Protect notes

APKs installed directly from GitHub Releases can still show a Play Protect warning ("Unknown developer" or "App wasn't recognized") because they are distributed outside Google Play. Manifest hardening and R8 shrinking reduce avoidable flags, and a persistent release keystore enables consistent signing and in-place upgrades, while automatic Play Protect clearance only applies to apps distributed through Google Play / Play App Signing.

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
gh attestation verify kineticlog-v3.0.14.apk --repo lksmxer/kinetic-gain-log
```

### Building the APK locally

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

## Optional Google Drive sync setup

KineticLog works completely offline without an account. Hosted builds and official Android APKs include a built-in OAuth Client ID (`VITE_GOOGLE_CLIENT_ID`), so you can sign in with one click from the top bar, Quick Settings, or Settings > Cloud Sync.

If you self-host or want to use your own Google Cloud project:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and enable the Google Drive API.
2. Under **Google Auth Platform**, set **Audience** to **In production** (otherwise only whitelisted test accounts can sign in) and link your Privacy Policy URL. If you upload an App logo, verify homepage ownership in Google Search Console.
3. Create an OAuth 2.0 Client ID (type: Web application) and add your web origin (for example `https://lksmxer.github.io` or `http://localhost:8080`) under Authorized JavaScript origins.
4. Add `https://lksmxer.github.io/kinetic-gain-log/auth-callback.html` (or your hosted equivalent) under Authorized redirect URIs for 1-step mobile browser and Android APK sign-in.
5. Set `VITE_GOOGLE_CLIENT_ID` as a repository variable or build-time env var (or paste it under Settings > Cloud Sync > Advanced setup).

Sync uses `https://www.googleapis.com/auth/drive.file`, so KineticLog only reads and writes files it creates inside the `KineticLog` folder. Short-lived access tokens (about 1 hour) and your account display name/email hint are cached locally in `localStorage` so mobile reloads do not drop your session, and disconnecting revokes and clears them. See the [Privacy Policy](./public/privacy.html) ([live page](https://lksmxer.github.io/kinetic-gain-log/privacy.html)).

## Local development

Requires Node 24 (matches CI workflows) and Bun for unit tests.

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

## Security and privacy

See [SECURITY.md](./SECURITY.md) for vulnerability reporting details.

- Workouts, drafts, target rules, and settings live locally in `localStorage` (`kinetic-gain-log-v2`).
- There is no KineticLog backend, cookie banner, or analytics script.
- Imported JSON is parsed with `secure-json-parse` (stripping `__proto__` and `constructor`) and validated with Zod before updating state.
- Google Drive sync is optional, scoped to `drive.file`, and caches the ~1-hour OAuth access token and email hint locally for mobile reload resilience until you disconnect or it expires.

## License

Dual-licensed under the [Apache License 2.0](./LICENSE-APACHE) and the [MIT License](./LICENSE-MIT), at your option. See [LICENSE](./LICENSE).
