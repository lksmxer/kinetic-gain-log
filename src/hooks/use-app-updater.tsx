import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PluginListenerHandle } from "@capacitor/core";
import {
  AppUpdater,
  evaluateRemoteUpdate,
  fetchVersionManifest,
  getLocalBuildInfo,
  LAST_UPDATE_CHECK_KEY,
  shouldAutoCheckUpdate,
  type RemoteVersionManifest,
} from "@/lib/appUpdater";
import { isNativeApp } from "@/lib/nativeOAuth";

export type UpdaterStatus =
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "extracting"
  | "ready"
  | "error";

interface AppUpdaterContextValue {
  supported: boolean;
  status: UpdaterStatus;
  updateKind: "ota" | "apk" | null;
  remote: RemoteVersionManifest | null;
  stagedVersion: string | null;
  progress: number;
  bytesDownloaded: number;
  totalBytes: number;
  errorMessage: string | null;
  dismissed: boolean;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  startDownload: () => Promise<void>;
  restartToApply: () => Promise<void>;
  dismissBanner: () => void;
}

const AppUpdaterContext = createContext<AppUpdaterContextValue | null>(null);

function readLastCheckMs(): number | null {
  try {
    const raw = localStorage.getItem(LAST_UPDATE_CHECK_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeLastCheckMs(nowMs: number): void {
  try {
    localStorage.setItem(LAST_UPDATE_CHECK_KEY, String(nowMs));
  } catch {
    // Ignore storage quota errors for optional update check timestamp.
  }
}

export const AppUpdaterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const supported = isNativeApp();
  const [status, setStatus] = useState<UpdaterStatus>("idle");
  const [updateKind, setUpdateKind] = useState<"ota" | "apk" | null>(null);
  const [remote, setRemote] = useState<RemoteVersionManifest | null>(null);
  const [stagedVersion, setStagedVersion] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [bytesDownloaded, setBytesDownloaded] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const checkingRef = useRef(false);
  const progressListenerRef = useRef<PluginListenerHandle | null>(null);

  const clearProgressListener = useCallback(async () => {
    const handle = progressListenerRef.current;
    progressListenerRef.current = null;
    if (handle) {
      await handle.remove().catch(() => undefined);
    }
  }, []);

  const checkForUpdates = useCallback(
    async (manual = false) => {
      if (!supported || checkingRef.current) return;
      checkingRef.current = true;
      setErrorMessage(null);
      if (manual) {
        setStatus("checking");
        setDismissed(false);
      }

      try {
        const manifest = await fetchVersionManifest();
        writeLastCheckMs(Date.now());
        const decision = evaluateRemoteUpdate(getLocalBuildInfo(), manifest);
        if (decision.kind === "up-to-date") {
          setRemote(null);
          setUpdateKind(null);
          setStatus((prev) => (prev === "ready" ? prev : "up-to-date"));
        } else {
          setRemote(decision.remote);
          setUpdateKind(decision.kind);
          setDismissed(false);
          setStatus((prev) =>
            prev === "downloading" || prev === "extracting" ? prev : "available"
          );
        }
      } catch (err) {
        if (manual) {
          setStatus("error");
          setErrorMessage(err instanceof Error ? err.message : "Could not check for updates.");
        }
      } finally {
        checkingRef.current = false;
      }
    },
    [supported]
  );

  const startDownload = useCallback(async () => {
    if (!supported || !remote || !updateKind) return;
    if (updateKind === "apk") {
      try {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url: remote.apkUrl });
      } catch {
        window.open(remote.apkUrl, "_blank", "noopener,noreferrer");
      }
      return;
    }

    setErrorMessage(null);
    setDismissed(false);
    setStatus("downloading");
    setProgress(0);
    setBytesDownloaded(0);
    setTotalBytes(remote.bundleSize);

    try {
      await clearProgressListener();
      progressListenerRef.current = await AppUpdater.addListener("downloadProgress", (event) => {
        setStatus(event.phase === "extracting" ? "extracting" : "downloading");
        setProgress(Math.max(0, Math.min(100, event.percent)));
        setBytesDownloaded(event.bytesDownloaded);
        setTotalBytes(event.totalBytes || remote.bundleSize);
      });

      const res = await AppUpdater.downloadBundle({
        url: remote.bundleUrl,
        sha256: remote.bundleSha256,
        version: remote.version,
        expectedSize: remote.bundleSize,
      });

      setStagedVersion(res.version);
      setProgress(100);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Update download failed.");
    } finally {
      await clearProgressListener();
    }
  }, [supported, remote, updateKind, clearProgressListener]);

  const restartToApply = useCallback(async () => {
    if (!supported) return;
    try {
      await AppUpdater.applyUpdate();
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Could not restart into update.");
    }
  }, [supported]);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
  }, []);

  useEffect(() => {
    if (!supported) return;
    let active = true;

    void AppUpdater.notifyReady().catch(() => undefined);
    void AppUpdater.getBundleInfo()
      .then((info) => {
        if (!active) return;
        if (info.hasStagedUpdate && info.stagedVersion) {
          setStagedVersion(info.stagedVersion);
          setUpdateKind("ota");
          setProgress(100);
          setStatus("ready");
          return;
        }
        if (shouldAutoCheckUpdate(readLastCheckMs())) {
          void checkForUpdates(false);
        }
      })
      .catch(() => {
        if (active && shouldAutoCheckUpdate(readLastCheckMs())) {
          void checkForUpdates(false);
        }
      });

    return () => {
      active = false;
      void clearProgressListener();
    };
  }, [supported, checkForUpdates, clearProgressListener]);

  const value = useMemo<AppUpdaterContextValue>(
    () => ({
      supported,
      status,
      updateKind,
      remote,
      stagedVersion,
      progress,
      bytesDownloaded,
      totalBytes,
      errorMessage,
      dismissed,
      checkForUpdates,
      startDownload,
      restartToApply,
      dismissBanner,
    }),
    [
      supported,
      status,
      updateKind,
      remote,
      stagedVersion,
      progress,
      bytesDownloaded,
      totalBytes,
      errorMessage,
      dismissed,
      checkForUpdates,
      startDownload,
      restartToApply,
      dismissBanner,
    ]
  );

  return <AppUpdaterContext.Provider value={value}>{children}</AppUpdaterContext.Provider>;
};

export function useAppUpdater(): AppUpdaterContextValue {
  const ctx = useContext(AppUpdaterContext);
  if (!ctx) {
    throw new Error("useAppUpdater must be used inside AppUpdaterProvider");
  }
  return ctx;
}
