import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Workout } from "@/models/workout";
import {
  clearDriveCache,
  DriveApiError,
  DriveFileSummary,
  DriveUserProfile,
  ensureAppFolder,
  fetchDriveUserProfile,
  hasBuiltInGoogleClientId,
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
import { MergeStats } from "@/lib/syncMerge";
import { useWorkoutStore } from "@/lib/store";
import { isNativeApp, recoverNativeRedirect, requestDriveTokenNative } from "@/lib/nativeOAuth";
import { clearDriveToken, loadDriveToken, saveDriveToken } from "@/lib/driveSession";
import { useToast } from "@/hooks/use-toast";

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
  } = useWorkoutStore();
  const { toast } = useToast();

  const [status, setStatus] = useState<DriveSyncStatus>("disconnected");
  const [account, setAccount] = useState<DriveUserProfile | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => readLastSync());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gisReady, setGisReady] = useState(false);

  const tokenRef = useRef<{ accessToken: string; expiresAt: number } | null>(null);
  const lastHandledRevisionRef = useRef(syncRevision);
  const workoutsRef = useRef(workouts);
  const deletedRef = useRef(deleted);
  const exerciseTargetsRef = useRef(exerciseTargets);

  useEffect(() => {
    workoutsRef.current = workouts;
    deletedRef.current = deleted;
    exerciseTargetsRef.current = exerciseTargets;
  }, [workouts, deleted, exerciseTargets]);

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
    [toast]
  );

  const syncNow = useCallback(
    async (silent: boolean = false): Promise<MergeStats | null> => {
      let accessToken: string;
      try {
        accessToken = ensureValidToken();
      } catch {
        return null;
      }

      setStatus("syncing");
      setErrorMessage(null);
      try {
        const result = await syncVaultWithDrive(accessToken, {
          workouts: workoutsRef.current,
          deleted: deletedRef.current,
          exerciseTargets: exerciseTargetsRef.current,
        });
        applySyncedVault(result.merged);
        lastHandledRevisionRef.current = syncRevision;
        persistLastSync(result.syncedAt);
        setStatus("connected");
        if (!silent) {
          toast({
            title: "Google Drive synced",
            description: `${result.merged.workouts.length} workout${
              result.merged.workouts.length === 1 ? "" : "s"
            } and ${(result.merged.exerciseTargets ?? []).length} target rule${
              (result.merged.exerciseTargets ?? []).length === 1 ? "" : "s"
            } up to date.`,
          });
        }
        return result.stats;
      } catch (err) {
        handleApiError(err, "Drive sync failed");
        return null;
      }
    },
    [ensureValidToken, applySyncedVault, syncRevision, persistLastSync, toast, handleApiError]
  );

  const connect = useCallback(async () => {
    if (!effectiveClientId) {
      toast({
        title: "Google Client ID required",
        description: "Add your OAuth Web Client ID in the Google Drive Sync card first.",
        variant: "destructive",
      });
      return;
    }

    setStatus("connecting");
    setErrorMessage(null);
    try {
      let token;
      if (isNativeApp()) {
        token = await requestDriveTokenNative(effectiveClientId);
      } else {
        const ready = gisReady || (await waitForGis(4000));
        setGisReady(ready);
        if (!ready) {
          throw new Error("Google Identity Services could not load. Verify network access.");
        }
        token = await requestDriveAccessToken(effectiveClientId, "select_account");
      }
      tokenRef.current = token;
      saveDriveToken(token);
      clearDriveCache();

      const profile = await fetchDriveUserProfile(token.accessToken);
      setAccount(profile);
      setStatus("connected");
      toast({
        title: "Connected to Google Drive",
        description: profile.emailAddress || profile.displayName,
      });

      // Perform an immediate merge sync so both devices stay in step
      await syncNow(true);
    } catch (err) {
      tokenRef.current = null;
      clearDriveToken();
      setAccount(null);
      setStatus("disconnected");
      const msg = err instanceof Error ? err.message : "Could not connect to Google Drive.";
      setErrorMessage(msg);
      toast({
        title: "Google sign-in failed",
        description: msg,
        variant: "destructive",
      });
    }
  }, [effectiveClientId, gisReady, toast, syncNow]);

  // Restore the session after a reload, tab discard or Android app restart (common on phones)
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    (async () => {
      let token = loadDriveToken();
      const recovered = await recoverNativeRedirect().catch(() => null);
      if (recovered) {
        if (recovered.ok) {
          token = { accessToken: recovered.accessToken, expiresAt: recovered.expiresAt };
          saveDriveToken(token);
        } else if (!token) {
          setErrorMessage(recovered.error);
        }
      }
      if (!token) return;
      tokenRef.current = token;
      try {
        const profile = await fetchDriveUserProfile(token.accessToken);
        setAccount(profile);
        setStatus("connected");
        await syncNow(true);
      } catch (err) {
        if (err instanceof DriveApiError && err.isAuthError) {
          tokenRef.current = null;
          clearDriveToken();
          setStatus("expired");
          setErrorMessage("Your Google session expired. Reconnect to resume Drive sync.");
        } else {
          // Likely offline; keep the token and let the next sync retry
          setStatus("connected");
        }
      }
    })();
  }, [syncNow]);

  const disconnect = useCallback(async () => {
    const token = tokenRef.current;
    tokenRef.current = null;
    clearDriveToken();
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
  }, [toast]);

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
      const saved = await pushVaultToDrive(accessToken, {
        workouts: workoutsRef.current,
        deleted: deletedRef.current,
        exerciseTargets: exerciseTargetsRef.current,
      });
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
  }, [ensureValidToken, persistLastSync, toast, handleApiError]);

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
  }, [ensureValidToken, applyVaultImport, persistLastSync, toast, handleApiError]);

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
        const fileName = `${safeName}.json`;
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
    [ensureValidToken, toast, handleApiError]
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
