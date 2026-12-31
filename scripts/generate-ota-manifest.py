#!/usr/bin/env python3
"""Generate dist/web-bundle.zip and dist/version.json for KineticLog Android OTA updates."""

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys
import zipfile

EXCLUDED_FILES = {"sw.js", "version.json", "web-bundle.zip", "og-preview.png", "sitemap.xml"}
HOSTED_BASE = "https://lksmxer.github.io/kinetic-gain-log"
REPO_BASE = "https://github.com/lksmxer/kinetic-gain-log"


def compute_version_code(version: str) -> int:
    base = version.split("-", 1)[0]
    parts = [int(p) if p.isdigit() else 0 for p in base.split(".")]
    while len(parts) < 3:
        parts.append(0)
    return parts[0] * 10000 + parts[1] * 100 + parts[2]


def main() -> int:
    dist_dir = Path(sys.argv[1] if len(sys.argv) > 1 else "dist").resolve()
    pkg_path = Path(sys.argv[2] if len(sys.argv) > 2 else "package.json").resolve()

    if not dist_dir.is_dir():
        print(f"ERROR: dist directory not found: {dist_dir}", file=sys.stderr)
        return 1
    if not (dist_dir / "index.html").is_file():
        print(f"ERROR: index.html missing in {dist_dir}", file=sys.stderr)
        return 1

    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
    version = str(pkg["version"])
    version_code = compute_version_code(version)
    native_version = int(pkg.get("kineticNativeVersion", 1))

    bundle_path = dist_dir / "web-bundle.zip"
    if bundle_path.exists():
        bundle_path.unlink()

    files = sorted(
        (
            p
            for p in dist_dir.rglob("*")
            if p.is_file()
            and (rel := p.relative_to(dist_dir).as_posix()) not in EXCLUDED_FILES
            and not rel.startswith("screenshots/")
        ),
        key=lambda p: p.relative_to(dist_dir).as_posix(),
    )

    with zipfile.ZipFile(bundle_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in files:
            arcname = file_path.relative_to(dist_dir).as_posix()
            # Deterministic zip metadata keeps hashes reproducible across identical builds.
            info = zipfile.ZipInfo(arcname, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            zf.writestr(info, file_path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    digest = hashlib.sha256(bundle_path.read_bytes()).hexdigest().lower()
    bundle_size = bundle_path.stat().st_size

    manifest = {
        "version": version,
        "versionCode": version_code,
        "nativeVersion": native_version,
        "bundleUrl": f"{HOSTED_BASE}/web-bundle.zip",
        "bundleSha256": digest,
        "bundleSize": bundle_size,
        "apkUrl": f"{REPO_BASE}/releases/download/v{version}/kineticlog-v{version}.apk",
        "releaseUrl": f"{REPO_BASE}/releases/tag/v{version}",
        "builtAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }

    manifest_path = dist_dir / "version.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(
        f"Generated {manifest_path.name} and {bundle_path.name} "
        f"(v{version}, code={version_code}, native={native_version}, "
        f"{len(files)} files, {bundle_size} bytes, sha256={digest[:12]}...)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
