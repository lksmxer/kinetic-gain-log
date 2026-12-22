// Optional Google Drive REST v3 + Google Identity Services (GIS) client.
// Short-lived access tokens (~1 hour) are cached locally via driveSession.ts for mobile reloads.
// Scope is least-privilege `drive.file` so KineticLog can only access files it creates.

import { vaultSchema } from "@/models/workout";
import type { KineticVault } from "@/models/workout";
import { mergeVaults } from "@/lib/syncMerge";
import type { MergeStats, SyncPayload } from "@/lib/syncMerge";
import sjson from "secure-json-parse";

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const DRIVE_APP_FOLDER_NAME = "KineticLog";
export const DRIVE_VAULT_FILE_NAME = "kinetic-log-vault.json";

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";

export interface DriveUserProfile {
  displayName: string;
  emailAddress: string;
  photoLink?: string;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

export interface DriveTokenResult {
  accessToken: string;
  expiresAt: number;
}

export type DriveAuthError = Error & { code?: string };

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export class DriveApiError extends Error {
  status: number;
  isAuthError: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DriveApiError";
    this.status = status;
    this.isAuthError = status === 401;
  }
}

export function resolveGoogleClientId(customClientId?: string): string {
  const custom = customClientId?.trim();
  if (custom) return custom;
  const envVal = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return envVal || "";
}

export function hasBuiltInGoogleClientId(): boolean {
  return Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim());
}

export function isGisAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof google !== "undefined" &&
    Boolean(google.accounts?.oauth2?.initTokenClient)
  );
}

export function waitForGis(timeoutMs: number = 6000): Promise<boolean> {
  if (isGisAvailable()) return Promise.resolve(true);
  if (typeof window === "undefined") return Promise.resolve(false);

  return new Promise((resolve) => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (isGisAvailable()) {
        window.clearInterval(timer);
        resolve(true);
      } else if (Date.now() - started >= timeoutMs) {
        window.clearInterval(timer);
        resolve(false);
      }
    }, 150);
  });
}

function makeAuthError(message: string, code?: string): DriveAuthError {
  const error = new Error(message) as DriveAuthError;
  if (code) error.code = code;
  return error;
}

export function requestDriveAccessToken(
  clientId: string,
  prompt: "" | "consent" | "select_account" = "select_account",
  loginHint?: string
): Promise<DriveTokenResult> {
  const trimmed = clientId.trim();
  if (!trimmed) {
    return Promise.reject(new Error("Missing Google OAuth Client ID."));
  }
  if (!isGisAvailable()) {
    return Promise.reject(
      new Error("Google Identity Services did not load. Check your connection or ad blocker.")
    );
  }

  return new Promise((resolve, reject) => {
    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: trimmed,
        scope: DRIVE_SCOPE,
        ...(loginHint ? { login_hint: loginHint } : {}),
        callback: (response) => {
          if (!response || response.error) {
            const errMsg = response?.error_description || response?.error || "Authorization cancelled.";
            reject(makeAuthError(errMsg, response?.error));
            return;
          }
          const expiresInSec = Number(response.expires_in) || 3600;
          resolve({
            accessToken: response.access_token,
            expiresAt: Date.now() + expiresInSec * 1000,
          });
        },
        error_callback: (err) => {
          reject(
            makeAuthError(
              err?.message || "Google sign-in popup was closed or blocked.",
              err?.type
            )
          );
        },
      });
      client.requestAccessToken({
        prompt,
        ...(loginHint ? { login_hint: loginHint } : {}),
      });
    } catch (err) {
      reject(err instanceof Error ? err : new Error("Failed to start Google sign-in."));
    }
  });
}

export function revokeDriveAccessToken(accessToken: string): Promise<void> {
  return new Promise((resolve) => {
    if (!accessToken || typeof google === "undefined" || !google.accounts?.oauth2?.revoke) {
      resolve();
      return;
    }
    google.accounts.oauth2.revoke(accessToken, () => resolve());
  });
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {},
  fetchImpl: FetchLike = fetch
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await fetchImpl(url, { ...init, headers });
  if (!res.ok) {
    let detail = `Google Drive request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error?.message) {
        detail = body.error.message;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new DriveApiError(detail, res.status);
  }
  return res;
}

export async function fetchDriveUserProfile(
  accessToken: string,
  fetchImpl: FetchLike = fetch
): Promise<DriveUserProfile> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress,photoLink)`,
    accessToken,
    { method: "GET" },
    fetchImpl
  );
  const data = (await res.json()) as {
    user?: { displayName?: string; emailAddress?: string; photoLink?: string };
  };
  return {
    displayName: data.user?.displayName || "Google Account",
    emailAddress: data.user?.emailAddress || "",
    photoLink: data.user?.photoLink,
  };
}

let cachedFolderId: string | null = null;
let cachedFolderToken: string | null = null;

export function clearDriveCache(): void {
  cachedFolderId = null;
  cachedFolderToken = null;
}

export async function ensureAppFolder(
  accessToken: string,
  folderName: string = DRIVE_APP_FOLDER_NAME,
  fetchImpl: FetchLike = fetch
): Promise<string> {
  if (cachedFolderId && cachedFolderToken === accessToken && folderName === DRIVE_APP_FOLDER_NAME) {
    return cachedFolderId;
  }

  const q = `name='${escapeDriveQueryValue(folderName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const params = new URLSearchParams({
    q,
    spaces: "drive",
    fields: "files(id,name)",
    pageSize: "1",
  });

  const listRes = await driveFetch(
    `${DRIVE_API_BASE}/files?${params.toString()}`,
    accessToken,
    { method: "GET" },
    fetchImpl
  );
  const listData = (await listRes.json()) as { files?: { id: string; name: string }[] };
  if (listData.files && listData.files.length > 0 && listData.files[0].id) {
    const id = listData.files[0].id;
    if (folderName === DRIVE_APP_FOLDER_NAME) {
      cachedFolderId = id;
      cachedFolderToken = accessToken;
    }
    return id;
  }

  const createRes = await driveFetch(
    `${DRIVE_API_BASE}/files?fields=id`,
    accessToken,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
      }),
    },
    fetchImpl
  );
  const created = (await createRes.json()) as { id: string };
  if (folderName === DRIVE_APP_FOLDER_NAME) {
    cachedFolderId = created.id;
    cachedFolderToken = accessToken;
  }
  return created.id;
}

export async function listDriveJsonFiles(
  accessToken: string,
  folderId?: string,
  fetchImpl: FetchLike = fetch
): Promise<DriveFileSummary[]> {
  const parts = ["mimeType='application/json'", "trashed=false"];
  if (folderId) {
    parts.push(`'${escapeDriveQueryValue(folderId)}' in parents`);
  }
  const params = new URLSearchParams({
    q: parts.join(" and "),
    spaces: "drive",
    fields: "files(id,name,modifiedTime,size)",
    orderBy: "modifiedTime desc",
    pageSize: "50",
  });
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?${params.toString()}`,
    accessToken,
    { method: "GET" },
    fetchImpl
  );
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files ?? [];
}

export async function readDriveFileContent(
  accessToken: string,
  fileId: string,
  fetchImpl: FetchLike = fetch
): Promise<string> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken,
    { method: "GET" },
    fetchImpl
  );
  return await res.text();
}

export interface UpsertDriveFileOptions {
  fileName: string;
  content: string;
  folderId?: string;
  existingFileId?: string | null;
}

export async function upsertDriveJsonFile(
  accessToken: string,
  options: UpsertDriveFileOptions,
  fetchImpl: FetchLike = fetch
): Promise<{ id: string; modifiedTime?: string }> {
  const { fileName, content, folderId, existingFileId } = options;

  let fileId = existingFileId ?? null;
  if (!fileId) {
    const queryParts = [
      `name='${escapeDriveQueryValue(fileName)}'`,
      "trashed=false",
    ];
    if (folderId) {
      queryParts.push(`'${escapeDriveQueryValue(folderId)}' in parents`);
    }
    const params = new URLSearchParams({
      q: queryParts.join(" and "),
      spaces: "drive",
      fields: "files(id,name)",
      pageSize: "1",
    });
    const listRes = await driveFetch(
      `${DRIVE_API_BASE}/files?${params.toString()}`,
      accessToken,
      { method: "GET" },
      fetchImpl
    );
    const listData = (await listRes.json()) as { files?: { id: string }[] };
    fileId = listData.files?.[0]?.id ?? null;
  }

  if (fileId) {
    const res = await driveFetch(
      `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,modifiedTime`,
      accessToken,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: content,
      },
      fetchImpl
    );
    return (await res.json()) as { id: string; modifiedTime?: string };
  }

  const boundary = `kineticlog_${Math.random().toString(36).slice(2)}`;
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelim = `\r\n--${boundary}--`;
  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name: fileName,
    mimeType: "application/json",
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const multipartBody =
    `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata) +
    `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    content +
    closeDelim;

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,modifiedTime`,
    accessToken,
    {
      method: "POST",
      headers: {
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
    fetchImpl
  );
  return (await res.json()) as { id: string; modifiedTime?: string };
}

function safeParseVault(raw: string): KineticVault | null {
  try {
    const parsed = sjson.parse(raw, { protoAction: "remove", constructorAction: "remove" });
    const res = vaultSchema.safeParse(parsed);
    return res.success ? res.data : null;
  } catch {
    return null;
  }
}

export interface SyncVaultResult {
  merged: KineticVault;
  fileId: string;
  syncedAt: string;
  stats: MergeStats;
}

export async function findVaultFile(
  accessToken: string,
  folderId: string,
  fetchImpl: FetchLike = fetch
): Promise<DriveFileSummary | null> {
  const q = [
    `name='${escapeDriveQueryValue(DRIVE_VAULT_FILE_NAME)}'`,
    `'${escapeDriveQueryValue(folderId)}' in parents`,
    "trashed=false",
  ].join(" and ");
  const params = new URLSearchParams({
    q,
    spaces: "drive",
    fields: "files(id,name,modifiedTime,size)",
    pageSize: "1",
  });
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?${params.toString()}`,
    accessToken,
    { method: "GET" },
    fetchImpl
  );
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files?.[0] ?? null;
}

function mergeSettingsByTimestamp(
  localSettings: KineticVault["settings"] | undefined,
  remoteSettings: KineticVault["settings"] | undefined
): KineticVault["settings"] | undefined {
  if (!localSettings) return remoteSettings;
  if (!remoteSettings) return localSettings;
  const localTs = localSettings.settingsUpdatedAt ?? "";
  const remoteTs = remoteSettings.settingsUpdatedAt ?? "";
  return remoteTs > localTs ? remoteSettings : localSettings;
}

export async function syncVaultWithDrive(
  accessToken: string,
  localPayload: SyncPayload,
  fetchImpl: FetchLike = fetch,
  localSettings?: KineticVault["settings"]
): Promise<SyncVaultResult> {
  const folderId = await ensureAppFolder(accessToken, DRIVE_APP_FOLDER_NAME, fetchImpl);
  const existing = await findVaultFile(accessToken, folderId, fetchImpl);

  let remotePayload: SyncPayload = { workouts: [], deleted: [], exerciseTargets: [] };
  let remoteSettings: KineticVault["settings"] | undefined;
  if (existing?.id) {
    const text = await readDriveFileContent(accessToken, existing.id, fetchImpl);
    const parsed = safeParseVault(text);
    if (!parsed) {
      throw new Error("Remote Drive vault could not be parsed. Refusing to overwrite it.");
    }
    remotePayload = {
      workouts: parsed.workouts,
      deleted: parsed.deleted,
      exerciseTargets: parsed.exerciseTargets ?? [],
    };
    remoteSettings = parsed.settings;
  }

  const mergeResult = mergeVaults(localPayload, remotePayload);
  const syncedAt = new Date().toISOString();
  const mergedVault: KineticVault = {
    schemaVersion: 1,
    exportedAt: syncedAt,
    workouts: mergeResult.workouts,
    deleted: mergeResult.deleted,
    exerciseTargets: mergeResult.exerciseTargets,
    settings: mergeSettingsByTimestamp(localSettings, remoteSettings),
  };

  const saved = await upsertDriveJsonFile(
    accessToken,
    {
      fileName: DRIVE_VAULT_FILE_NAME,
      content: JSON.stringify(mergedVault, null, 2),
      folderId,
      existingFileId: existing?.id ?? null,
    },
    fetchImpl
  );

  return {
    merged: mergedVault,
    fileId: saved.id,
    syncedAt,
    stats: mergeResult.stats,
  };
}

export async function pushVaultToDrive(
  accessToken: string,
  localPayload: SyncPayload,
  fetchImpl: FetchLike = fetch,
  localSettings?: KineticVault["settings"]
): Promise<{ fileId: string; syncedAt: string }> {
  const folderId = await ensureAppFolder(accessToken, DRIVE_APP_FOLDER_NAME, fetchImpl);
  const existing = await findVaultFile(accessToken, folderId, fetchImpl);
  const syncedAt = new Date().toISOString();
  const vault: KineticVault = {
    schemaVersion: 1,
    exportedAt: syncedAt,
    workouts: localPayload.workouts,
    deleted: localPayload.deleted,
    exerciseTargets: localPayload.exerciseTargets ?? [],
    ...(localSettings ? { settings: localSettings } : {}),
  };
  const saved = await upsertDriveJsonFile(
    accessToken,
    {
      fileName: DRIVE_VAULT_FILE_NAME,
      content: JSON.stringify(vault, null, 2),
      folderId,
      existingFileId: existing?.id ?? null,
    },
    fetchImpl
  );
  return { fileId: saved.id, syncedAt };
}

export async function pullVaultFromDrive(
  accessToken: string,
  fetchImpl: FetchLike = fetch
): Promise<KineticVault | null> {
  const folderId = await ensureAppFolder(accessToken, DRIVE_APP_FOLDER_NAME, fetchImpl);
  const existing = await findVaultFile(accessToken, folderId, fetchImpl);
  if (!existing?.id) return null;
  const text = await readDriveFileContent(accessToken, existing.id, fetchImpl);
  return safeParseVault(text);
}
