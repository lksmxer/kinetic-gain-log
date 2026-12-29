import { describe, expect, test } from "bun:test";
import {
  evaluateRemoteUpdate,
  remoteVersionManifestSchema,
  shouldAutoCheckUpdate,
  UPDATE_CHECK_INTERVAL_MS,
  type RemoteVersionManifest,
} from "./appUpdater";

const VALID_MANIFEST: RemoteVersionManifest = {
  version: "3.0.15",
  versionCode: 30015,
  nativeVersion: 1,
  bundleUrl: "https://lksmxer.github.io/kinetic-gain-log/web-bundle.zip",
  bundleSha256: "a".repeat(64),
  bundleSize: 512000,
  apkUrl: "https://github.com/lksmxer/kinetic-gain-log/releases/download/v3.0.15/kineticlog-v3.0.15.apk",
  releaseUrl: "https://github.com/lksmxer/kinetic-gain-log/releases/tag/v3.0.15",
  builtAt: "2026-12-29T17:00:00Z",
};

describe("shouldAutoCheckUpdate", () => {
  test("returns true when never checked or older than 24h", () => {
    const now = 1_700_000_000_000;
    expect(shouldAutoCheckUpdate(null, now)).toBe(true);
    expect(shouldAutoCheckUpdate(0, now)).toBe(true);
    expect(shouldAutoCheckUpdate(now - UPDATE_CHECK_INTERVAL_MS, now)).toBe(true);
    expect(shouldAutoCheckUpdate(now - UPDATE_CHECK_INTERVAL_MS + 1000, now)).toBe(false);
  });
});

describe("evaluateRemoteUpdate", () => {
  const local = { version: "3.0.14", versionCode: 30014, nativeVersion: 1 };

  test("returns up-to-date when remote versionCode is equal or older", () => {
    expect(evaluateRemoteUpdate(local, { ...VALID_MANIFEST, versionCode: 30014 })).toEqual({
      kind: "up-to-date",
    });
    expect(evaluateRemoteUpdate(local, { ...VALID_MANIFEST, versionCode: 30013 })).toEqual({
      kind: "up-to-date",
    });
  });

  test("returns ota when remote versionCode is newer with matching nativeVersion", () => {
    expect(evaluateRemoteUpdate(local, VALID_MANIFEST)).toEqual({
      kind: "ota",
      remote: VALID_MANIFEST,
    });
  });

  test("returns apk when remote nativeVersion is higher", () => {
    const nativeBump = { ...VALID_MANIFEST, nativeVersion: 2 };
    expect(evaluateRemoteUpdate(local, nativeBump)).toEqual({
      kind: "apk",
      remote: nativeBump,
    });
  });
});

describe("remoteVersionManifestSchema", () => {
  test("accepts valid hosted manifest", () => {
    expect(remoteVersionManifestSchema.parse(VALID_MANIFEST)).toEqual(VALID_MANIFEST);
  });

  test("rejects non-HTTPS or foreign bundleUrl hosts and bad checksums", () => {
    expect(() =>
      remoteVersionManifestSchema.parse({
        ...VALID_MANIFEST,
        bundleUrl: "http://lksmxer.github.io/kinetic-gain-log/web-bundle.zip",
      })
    ).toThrow();
    expect(() =>
      remoteVersionManifestSchema.parse({
        ...VALID_MANIFEST,
        bundleUrl: "https://evil.example/web-bundle.zip",
      })
    ).toThrow();
    expect(() =>
      remoteVersionManifestSchema.parse({
        ...VALID_MANIFEST,
        bundleSha256: "not-a-sha",
      })
    ).toThrow();
    expect(() =>
      remoteVersionManifestSchema.parse({
        ...VALID_MANIFEST,
        apkUrl: "https://evil.example/app.apk",
      })
    ).toThrow();
  });
});
