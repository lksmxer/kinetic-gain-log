import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { pickSyncableSettings, Workout } from "@/models/workout";
import {
  clearDriveCache,
  DriveApiError,
  DriveAuthError,
  DriveFileSummary,
  DriveUserProfile,
  ensureAppFolder,
  fetchDriveUserProfile,
  hasBuiltInGoogleClientId,
  isGisAvailable,
  listDriveJsonFiles,
  pullVaultFromDrive,
  pushVaultToDrive,
  readDriveFileContent,
  requestDriveAccessToken,
  resolveGoogleClientId,
  revokeDriveAccessToken,
  syncVaultWithDrive,
  upsertDriveJsonFile,
  waitForGis,
} from "@/lib/googleDrive";
import { mergeVaults, MergeStats } from "@/lib/syncMerge";
import { useWorkoutStore } from "@/lib/store";
import {
  canUseHostedOAuthRedirect,
  consumeWebOAuthRedirect,
  isNativeApp,
  recoverNativeRedirect,
  requestDriveTokenNative,
  shouldPreferWebRedirect,
  startWebOAuthRedirect,
} from "@/lib/nativeOAuth";
import {
  clearDriveHint,
  clearDriveToken,
  loadDriveHint,
  loadDriveToken,
  saveDriveHint,
  saveDriveToken,
} from "@/lib/driveSession";
import { toast } from "@/hooks/use-toast";

export type DriveSyncStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "syncing"
  | "error"
  | "expired";

interface DriveSyncContextValue {
  status: DriveSyncStatus;
  account: DriveUserProfile | null;
  lastSyncedAt: string | null;
  errorMessage: string | null;
  gisReady: boolean;
  effectiveClientId: string;
  hasClientId: boolean;
  isBuiltInClientId: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  syncNow: (silent?: boolean) => Promise<MergeStats | null>;
  pushLocalToDrive: () => Promise<boolean>;
  pullReplaceFromDrive: () => Promise<boolean>;
  saveWorkoutToDrive: (workout: Workout) => Promise<boolean>;
  listFiles: () => Promise<DriveFileSummary[]>;
  loadFile: (fileId: string) => Promise<string>;
}

const DriveSyncContext = createContext<DriveSyncContextValue | undefined>(undefined);

const LAST_SYNC_KEY = "kinetic-gain-log-last-sync";

function readLastSync(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export const DriveSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    workouts,
    deleted,
    exerciseTargets,
    settings,
    syncRevision,
    applySyncedVault,
    applyVaultImport,
    updateSettings,
  } = useWorkoutStore();

  const [status, setStatus] = useState<DriveSyncStatus>("disconnected");
  const [account, setAccount] = useState<DriveUserProfile | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => readLastSync());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gisReady, setGisReady] = useState(false);

  const tokenRef = useRef<{ accessToken: string; expiresAt: number } | null>(null);
  const lastHandledRevisionRef = useRef(syncRevision);
  const syncPromiseRef = useRef<Promise<MergeStats | null> | null>(null);
  const workoutsRef = useRef(workouts);
  const deletedRef = useRef(deleted);
  const exerciseTargetsRef = useRef(exerciseTargets);
  const autoSyncRef = useRef(settings.autoSync);
  const settingsRef = useRef(settings);
  const syncRevisionRef = useRef(syncRevision);

  useEffect(() => {
    workoutsRef.current = workouts;
    deletedRef.current = deleted;
    exerciseTargetsRef.current = exerciseTargets;
    autoSyncRef.current = settings.autoSync;
    settingsRef.current = settings;
    syncRevisionRef.current = syncRevision;
  }, [workouts, deleted, exerciseTargets, settings, syncRevision]);

  useEffect(() => {
    let active = true;
    waitForGis(8000).then((ready) => {
      if (active) setGisReady(ready);
    });
    return () => {
      active = false;
    };
  }, []);

  const effectiveClientId = resolveGoogleClientId(settings.driveClientId);
  const isBuiltInClientId = hasBuiltInGoogleClientId();
  const hasClientId = Boolean(effectiveClientId);

  const persistLastSync = useCallback((iso: string) => {
    setLastSyncedAt(iso);
    try {
      window.localStorage.setItem(LAST_SYNC_KEY, iso);
    } catch {
      // Ignore storage error
    }
  }, []);

  const ensureValidToken = useCallback((): string => {
    const token = tokenRef.current;
    if (!token || Date.now() >= token.expiresAt - 15_000) {
      tokenRef.current = null;
      clearDriveToken();
      setStatus("expired");
      setErrorMessage("Your Google session expired. Reconnect to keep syncing.");
      throw new DriveApiError("Session expired", 401);
    }
    return token.accessToken;
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallbackTitle: string) => {
      if (err instanceof DriveApiError && err.isAuthError) {
        tokenRef.current = null;
        clearDriveToken();
        clearDriveCache();
        setStatus("expired");
        setErrorMessage("Your Google session expired. Reconnect to resume Drive sync.");
      } else {
        const msg = err instanceof Error ? err.message : fallbackTitle;
        setStatus("error");
        setErrorMessage(msg);
      }
      toast({
        title: fallbackTitle,
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    },
    []
  );

  const syncNow = useCallback(
    async (silent: boolean = false): Promise<MergeStats | null> => {
      if (syncPromiseRef.current) {
        return syncPromiseRef.current;
      }

      let accessToken: string;
      try {
        accessToken = ensureValidToken();
      } catch {
        return null;
      }

      const runSync = (async () => {
        const startRev = syncRevisionRef.current;
        const syncableSettings = pickSyncableSettings(settingsRef.current);
        setStatus("syncing");
        setErrorMessage(null);
        try {
          const result = await syncVaultWithDrive(
            accessToken,
            {
              workouts: workoutsRef.current,
              deleted: deletedRef.current,
              exerciseTargets: exerciseTargetsRef.current,
            },
            fetch,
            syncableSettings
          );
          // Re-merge with latest local state if user logged or deleted something while sync was in flight.
          const mergedToApply =
            syncRevisionRef.current !== startRev
              ? {
                  ...result.merged,
                  ...mergeVaults(
                    {
                      workouts: workoutsRef.current,
                      deleted: deletedRef.current,
                      exerciseTargets: exerciseTargetsRef.current,
                    },
                    {
                      workouts: result.merged.workouts,
                      deleted: result.merged.deleted,
                      exerciseTargets: result.merged.exerciseTargets ?? [],
                    }
                  ),
                  // Avoid overwriting settings edited locally mid-sync; debounced auto-sync re-merges.
                  settings: undefined,
                }
              : result.merged;
          applySyncedVault(mergedToApply);
          lastHandledRevisionRef.current = startRev;
          persistLastSync(result.syncedAt);
          setStatus("connected");
          if (!silent) {
            toast({
              title: "Google Drive synced",
              description: `${mergedToApply.workouts.length} workout${
                mergedToApply.workouts.length === 1 ? "" : "s"
              } and ${(mergedToApply.exerciseTargets ?? []).length} target rule${
                (mergedToApply.exerciseTargets ?? []).length === 1 ? "" : "s"
              } up to date.`,
            });
          }
          return result.stats;
        } catch (err) {
          const isAuthError = err instanceof DriveApiError && err.isAuthError;
          if (silent && !isAuthError) {
            console.warn("Silent Drive sync failed:", err);
            setStatus("connected");
            return null;
          }
          handleApiError(err, "Drive sync failed");
          return null;
        }
      })().finally(() => {
        if (syncPromiseRef.current === runSync) {
          syncPromiseRef.current = null;
        }
      });

      syncPromiseRef.current = runSync;
      return runSync;
    },
    [ensureValidToken, applySyncedVault, persistLastSync, handleApiError]
  );

  const completeSignIn = useCallback(
    async (
      token: { accessToken: string; expiresAt: number },
      options: { showToast: boolean; enableAutoSync: boolean }
    ) => {
      tokenRef.current = token;
      saveDriveToken(token);
      clearDriveCache();

      const profile = await fetchDriveUserProfile(token.accessToken);
      setAccount(profile);
      saveDriveHint({ emailAddress: profile.emailAddress, displayName: profile.displayName });
      setStatus("connected");
      setErrorMessage(null);

      if (options.enableAutoSync && !autoSyncRef.current) {
        updateSettings({ autoSync: true });
      }
      if (options.showToast) {
        toast({
          title: "Connected to Google Drive",
          description: profile.emailAddress || profile.displayName,
        });
      }

      // Perform an immediate merge sync so both devices stay in step
      await syncNow(true);
    },
    [updateSettings, syncNow]
  );

  const connect = useCallback(async () => {
    if (!effectiveClientId) {
      toast({
        title: "Google Client ID required",
        description: "Add your OAuth Web Client ID in Settings > Cloud Sync > Advanced setup.",
        variant: "destructive",
      });
      return;
    }

    const hint = loadDriveHint();
    const isReconnect = Boolean(hint?.emailAddress) && status === "expired";
    const prompt: "" | "select_account" = isReconnect ? "" : "select_account";
    const loginHint = isReconnect ? hint?.emailAddress : undefined;

    setStatus("connecting");
    setErrorMessage(null);
    try {
      let token;
      if (isNativeApp()) {
        token = await requestDriveTokenNative(effectiveClientId, { loginHint, prompt });
      } else if (shouldPreferWebRedirect()) {
        startWebOAuthRedirect(effectiveClientId, { loginHint, prompt });
        return;
      } else {
        // Call requestDriveAccessToken directly inside the click gesture when GIS is already loaded.
        if (!isGisAvailable()) {
          const ready = await waitForGis(4000);
          setGisReady(ready);
          if (!ready) {
            throw new Error("Google Identity Services could not load. Verify network access.");
          }
        }
        try {
          token = await requestDriveAccessToken(effectiveClientId, prompt, loginHint);
        } catch (firstErr) {
          const code = (firstErr as DriveAuthError | undefined)?.code;
          if (code === "popup_failed_to_open" && canUseHostedOAuthRedirect()) {
            startWebOAuthRedirect(effectiveClientId, { loginHint, prompt });
            return;
          }
          if (
            isReconnect &&
            (code === "interaction_required" ||
              code === "consent_required" ||
              code === "login_required")
          ) {
            token = await requestDriveAccessToken(effectiveClientId, "select_account", loginHint);
          } else {
            throw firstErr;
          }
        }
      }
      await completeSignIn(token, { showToast: true, enableAutoSync: true });
    } catch (err) {
      tokenRef.current = null;
      clearDriveToken();
      setStatus(loadDriveHint() ? "expired" : "disconnected");
      if (!loadDriveHint()) {
        setAccount(null);
      }
      const msg = err instanceof Error ? err.message : "Could not connect to Google Drive.";
      setErrorMessage(msg);
      toast({
        title: "Google sign-in failed",
        description: msg,
        variant: "destructive",
      });
    }
  }, [effectiveClientId, status, completeSignIn]);

  // Restore session after reload, tab discard, web OAuth redirect, or Android cold-start deep link.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    (async () => {
      const webRedirect = consumeWebOAuthRedirect();
      if (webRedirect) {
        if (webRedirect.ok) {
          try {
            await completeSignIn(
              { accessToken: webRedirect.accessToken, expiresAt: webRedirect.expiresAt },
              { showToast: true, enableAutoSync: true }
            );
          } catch (err) {
            tokenRef.current = null;
            clearDriveToken();
            const msg = err instanceof Error ? err.message : "Could not finish Google sign-in.";
            setErrorMessage(msg);
            toast({ title: "Google sign-in failed", description: msg, variant: "destructive" });
          }
        } else {
          setErrorMessage(webRedirect.error);
          toast({
            title: "Google sign-in failed",
            description: webRedirect.error,
            variant: "destructive",
          });
        }
        return;
      }

      const recovered = await recoverNativeRedirect().catch(() => null);
      if (recovered) {
        if (recovered.ok) {
          try {
            await completeSignIn(
              { accessToken: recovered.accessToken, expiresAt: recovered.expiresAt },
              { showToast: true, enableAutoSync: true }
            );
          } catch (err) {
            tokenRef.current = null;
            clearDriveToken();
            const msg = err instanceof Error ? err.message : "Could not finish Google sign-in.";
            setErrorMessage(msg);
          }
        } else {
          setErrorMessage(recovered.error);
        }
        return;
      }

      const token = loadDriveToken();
      if (token) {
        tokenRef.current = token;
        try {
          const profile = await fetchDriveUserProfile(token.accessToken);
          setAccount(profile);
          saveDriveHint({ emailAddress: profile.emailAddress, displayName: profile.displayName });
          setStatus("connected");
          await syncNow(true);
        } catch (err) {
          if (err instanceof DriveApiError && err.isAuthError) {
            tokenRef.current = null;
            clearDriveToken();
            const hint = loadDriveHint();
            if (hint) {
              setAccount({ displayName: hint.displayName, emailAddress: hint.emailAddress });
            }
            setStatus("expired");
            setErrorMessage("Your Google session expired. Reconnect to resume Drive sync.");
          } else {
            // Likely offline; keep the token and cached account hint so the next sync retries.
            const hint = loadDriveHint();
            if (hint) {
              setAccount({ displayName: hint.displayName, emailAddress: hint.emailAddress });
            }
            setStatus("connected");
          }
        }
        return;
      }

      const hint = loadDriveHint();
      if (hint) {
        setAccount({ displayName: hint.displayName, emailAddress: hint.emailAddress });
        setStatus("expired");
      }
    })();
  }, [completeSignIn, syncNow]);

  const disconnect = useCallback(async () => {
    const token = tokenRef.current;
    tokenRef.current = null;
    clearDriveToken();
    clearDriveHint();
    clearDriveCache();
    setAccount(null);
    setStatus("disconnected");
    setErrorMessage(null);
    if (token) {
      await revokeDriveAccessToken(token.accessToken);
    }
    toast({
      title: "Google Drive disconnected",
      description: "All workouts remain safely stored on this device.",
    });
  }, []);

  const pushLocalToDrive = useCallback(async (): Promise<boolean> => {
    let accessToken: string;
    try {
      accessToken = ensureValidToken();
    } catch {
      return false;
    }
    setStatus("syncing");
    setErrorMessage(null);
    try {
      const saved = await pushVaultToDrive(
        accessToken,
        {
          workouts: workoutsRef.current,
          deleted: deletedRef.current,
          exerciseTargets: exerciseTargetsRef.current,
        },
        fetch,
        pickSyncableSettings(settingsRef.current)
      );
      persistLastSync(saved.syncedAt);
      setStatus("connected");
      toast({
        title: "Pushed local library to Drive",
        description: "Remote vault replaced with this device's data.",
      });
      return true;
    } catch (err) {
      handleApiError(err, "Push to Drive failed");
      return false;
    }
  }, [ensureValidToken, persistLastSync, handleApiError]);

  const pullReplaceFromDrive = useCallback(async (): Promise<boolean> => {
    let accessToken: string;
    try {
      accessToken = ensureValidToken();
    } catch {
      return false;
    }
    setStatus("syncing");
    setErrorMessage(null);
    try {
      const remote = await pullVaultFromDrive(accessToken);
      if (!remote) {
        setStatus("connected");
        toast({
          title: "No vault found on Drive",
          description: "Save or sync once to create kinetic-log-vault.json in your Drive.",
        });
        return false;
      }
      applyVaultImport(remote, "replace");
      persistLastSync(new Date().toISOString());
      setStatus("connected");
      toast({
        title: "Restored library from Drive",
        description: `Loaded ${remote.workouts.length} workout${remote.workouts.length === 1 ? "" : "s"}.`,
      });
      return true;
    } catch (err) {
      handleApiError(err, "Pull from Drive failed");
      return false;
    }
  }, [ensureValidToken, applyVaultImport, persistLastSync, handleApiError]);

  const saveWorkoutToDrive = useCallback(
    async (workout: Workout): Promise<boolean> => {
      let accessToken: string;
      try {
        accessToken = ensureValidToken();
      } catch {
        return false;
      }
      try {
        const folderId = await ensureAppFolder(accessToken);
        const safeName = workout.name.replace(/[^a-zA-Z0-9_\- ]/g, "").trim() || "workout";
        const safeDate = workout.date.replace(/[^a-zA-Z0-9_-]/g, "");
        const fileName = safeDate ? `${safeName}-${safeDate}.json` : `${safeName}.json`;
        await upsertDriveJsonFile(accessToken, {
          fileName,
          content: JSON.stringify(workout, null, 2),
          folderId,
        });
        toast({
          title: "Saved to Google Drive",
          description: `KineticLog/${fileName}`,
        });
        return true;
      } catch (err) {
        handleApiError(err, "Error saving to Google Drive");
        return false;
      }
    },
    [ensureValidToken, handleApiError]
  );

  const listFiles = useCallback(async (): Promise<DriveFileSummary[]> => {
    const accessToken = ensureValidToken();
    const folderId = await ensureAppFolder(accessToken);
    return listDriveJsonFiles(accessToken, folderId);
  }, [ensureValidToken]);

  const loadFile = useCallback(
    async (fileId: string): Promise<string> => {
      const accessToken = ensureValidToken();
      return readDriveFileContent(accessToken, fileId);
    },
    [ensureValidToken]
  );

  // Debounced auto-sync when connected and enabled
  useEffect(() => {
    if (!settings.autoSync) return;
    if (status !== "connected") return;
    if (syncRevision === lastHandledRevisionRef.current) return;

    const timer = window.setTimeout(() => {
      syncNow(true);
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [syncRevision, settings.autoSync, status, syncNow]);

  const value = useMemo<DriveSyncContextValue>(
    () => ({
      status,
      account,
      lastSyncedAt,
      errorMessage,
      gisReady,
      effectiveClientId,
      hasClientId,
      isBuiltInClientId,
      connect,
      disconnect,
      syncNow,
      pushLocalToDrive,
      pullReplaceFromDrive,
      saveWorkoutToDrive,
      listFiles,
      loadFile,
    }),
    [
      status,
      account,
      lastSyncedAt,
      errorMessage,
      gisReady,
      effectiveClientId,
      hasClientId,
      isBuiltInClientId,
      connect,
      disconnect,
      syncNow,
      pushLocalToDrive,
      pullReplaceFromDrive,
      saveWorkoutToDrive,
      listFiles,
      loadFile,
    ]
  );

  return <DriveSyncContext.Provider value={value}>{children}</DriveSyncContext.Provider>;
};

export function useDriveSync(): DriveSyncContextValue {
  const ctx = useContext(DriveSyncContext);
  if (!ctx) {
    throw new Error("useDriveSync must be used within a DriveSyncProvider");
  }
  return ctx;
}
