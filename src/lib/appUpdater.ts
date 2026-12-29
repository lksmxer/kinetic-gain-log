import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { z } from "zod";

export const VERSION_MANIFEST_URL = "https://lksmxer.github.io/kinetic-gain-log/version.json";
export const OBTAINIUM_ADD_URL =
  "https://apps.obtainium.imranr.dev/redirect.html?r=obtainium%3A%2F%2Fadd%2Fhttps%3A%2F%2Fgithub.com%2Flksmxer%2Fkinetic-gain-log";
export const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const LAST_UPDATE_CHECK_KEY = "kinetic-last-update-check";

export interface LocalBuildInfo {
  version: string;
  versionCode: number;
  nativeVersion: number;
}

export interface BundleInfo {
  activePath: string;
  isOtaActive: boolean;
  hasStagedUpdate: boolean;
  stagedVersion: string;
  nativeVersionCode: number;
  nativeVersionName: string;
}

export interface DownloadProgressEvent {
  phase: "downloading" | "extracting";
  percent: number;
  bytesDownloaded: number;
  totalBytes: number;
}

export interface AppUpdaterPluginContract {
  getBundleInfo(): Promise<BundleInfo>;
  downloadBundle(options: {
    url: string;
    sha256: string;
    version: string;
    expectedSize?: number;
  }): Promise<{ version: string; stagedPath: string }>;
  applyUpdate(): Promise<{ applied: boolean }>;
  notifyReady(): Promise<{ confirmed: boolean }>;
  addListener(
    eventName: "downloadProgress",
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

export const AppUpdater = registerPlugin<AppUpdaterPluginContract>("AppUpdater");

function isAllowedHttpsHost(raw: string, allowedHost: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && parsed.hostname.toLowerCase() === allowedHost;
  } catch {
    return false;
  }
}

export const remoteVersionManifestSchema = z.object({
  version: z.string().min(1),
  versionCode: z.number().int().positive(),
  nativeVersion: z.number().int().positive(),
  bundleUrl: z
    .string()
    .url()
    .refine((val) => isAllowedHttpsHost(val, "lksmxer.github.io"), {
      message: "bundleUrl must use https://lksmxer.github.io",
    }),
  bundleSha256: z.string().regex(/^[0-9a-fA-F]{64}$/),
  bundleSize: z.number().int().positive(),
  apkUrl: z
    .string()
    .url()
    .refine((val) => isAllowedHttpsHost(val, "github.com"), {
      message: "apkUrl must use https://github.com",
    }),
  releaseUrl: z
    .string()
    .url()
    .refine((val) => isAllowedHttpsHost(val, "github.com"), {
      message: "releaseUrl must use https://github.com",
    }),
  builtAt: z.string().optional(),
});

export type RemoteVersionManifest = z.infer<typeof remoteVersionManifestSchema>;

export type UpdateDecision =
  | { kind: "up-to-date" }
  | { kind: "ota"; remote: RemoteVersionManifest }
  | { kind: "apk"; remote: RemoteVersionManifest };

export function getLocalBuildInfo(): LocalBuildInfo {
  return {
    version: typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0",
    versionCode: typeof __APP_VERSION_CODE__ !== "undefined" ? __APP_VERSION_CODE__ : 0,
    nativeVersion: typeof __NATIVE_VERSION__ !== "undefined" ? __NATIVE_VERSION__ : 1,
  };
}

export function shouldAutoCheckUpdate(
  lastCheckedAtMs: number | null,
  nowMs: number = Date.now()
): boolean {
  if (lastCheckedAtMs === null || !Number.isFinite(lastCheckedAtMs) || lastCheckedAtMs <= 0) {
    return true;
  }
  return nowMs - lastCheckedAtMs >= UPDATE_CHECK_INTERVAL_MS;
}

export function evaluateRemoteUpdate(
  local: LocalBuildInfo,
  remote: RemoteVersionManifest
): UpdateDecision {
  if (remote.versionCode <= local.versionCode) {
    return { kind: "up-to-date" };
  }
  if (remote.nativeVersion > local.nativeVersion) {
    return { kind: "apk", remote };
  }
  return { kind: "ota", remote };
}

export async function fetchVersionManifest(
  fetchImpl: typeof fetch = fetch
): Promise<RemoteVersionManifest> {
  const response = await fetchImpl(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Update check failed (HTTP ${response.status}).`);
  }
  const raw = await response.json();
  return remoteVersionManifestSchema.parse(raw);
}
