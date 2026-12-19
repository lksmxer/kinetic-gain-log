# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in KineticLog, please report it
responsibly using GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Fill in the details and submit.

This opens a private security advisory that is visible only to the maintainers.
Please include a clear description of the issue, steps to reproduce, affected
version(s), and any suggested fix.

## Supported Versions

| Version | Supported |
| --- | --- |
| Latest `main` branch | Yes |
| Latest release | Yes |
| Older releases | No |

## Security Posture

- **Local-first storage:** workouts, drafts, and settings stay inside the device's `localStorage` with no KineticLog backend or analytics.
- **Optional Google Drive sync:** uses least-privilege `drive.file` scope via Google Identity Services (GIS) and REST v3 so KineticLog can only access files it creates inside the `KineticLog` folder. OAuth access tokens remain strictly in memory and are never saved to browser storage.
- **Safe imports:** pasted or uploaded JSON files are parsed with `secure-json-parse` (stripping prototype-pollution keys) and validated against Zod schemas before updating app state.
- **SLSA provenance:** release APKs are built in GitHub Actions with SLSA build provenance attestations (`gh attestation verify kineticlog-<version>.apk --repo lksmxer/kinetic-gain-log`).
