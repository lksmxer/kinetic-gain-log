// Persists the short-lived (about 1 hour) Drive access token so a reload, tab discard or
// Android activity restart does not drop the session. Mobile OSes kill background tabs and
// WebViews far more aggressively than desktop browsers, which made sync look broken on phones.
// The token only carries the drive.file scope and expires on its own.

export const DRIVE_SESSION_KEY = "kinetic-drive-session";
export const DRIVE_HINT_KEY = "kinetic-drive-hint";
export const PENDING_NATIVE_STATE_KEY = "kinetic-native-oauth-state";
export const PENDING_WEB_STATE_KEY = "kinetic-web-oauth-state";

export interface StoredDriveToken {
  accessToken: string;
  expiresAt: number;
}

export interface StoredDriveHint {
  emailAddress: string;
  displayName: string;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function saveDriveToken(token: StoredDriveToken, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(DRIVE_SESSION_KEY, JSON.stringify(token));
  } catch {
    // Storage full or blocked; session stays in memory only
  }
}

export function loadDriveToken(
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now()
): StoredDriveToken | null {
  try {
    const raw = storage?.getItem(DRIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDriveToken>;
    if (typeof parsed.accessToken !== "string" || !parsed.accessToken || typeof parsed.expiresAt !== "number") {
      storage?.removeItem(DRIVE_SESSION_KEY);
      return null;
    }
    if (now >= parsed.expiresAt - 60_000) {
      storage?.removeItem(DRIVE_SESSION_KEY);
      return null;
    }
    return { accessToken: parsed.accessToken, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function clearDriveToken(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(DRIVE_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function saveDriveHint(hint: StoredDriveHint, storage: StorageLike | null = defaultStorage()): void {
  try {
    if (!hint.emailAddress) return;
    storage?.setItem(
      DRIVE_HINT_KEY,
      JSON.stringify({ emailAddress: hint.emailAddress, displayName: hint.displayName || hint.emailAddress })
    );
  } catch {
    // Ignore
  }
}

export function loadDriveHint(storage: StorageLike | null = defaultStorage()): StoredDriveHint | null {
  try {
    const raw = storage?.getItem(DRIVE_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDriveHint>;
    if (typeof parsed.emailAddress !== "string" || !parsed.emailAddress) {
      storage?.removeItem(DRIVE_HINT_KEY);
      return null;
    }
    return {
      emailAddress: parsed.emailAddress,
      displayName: typeof parsed.displayName === "string" && parsed.displayName ? parsed.displayName : parsed.emailAddress,
    };
  } catch {
    return null;
  }
}

export function clearDriveHint(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(DRIVE_HINT_KEY);
  } catch {
    // Ignore
  }
}

export function savePendingNativeState(state: string, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(PENDING_NATIVE_STATE_KEY, state);
  } catch {
    // Ignore
  }
}

export function takePendingNativeState(storage: StorageLike | null = defaultStorage()): string | null {
  try {
    const value = storage?.getItem(PENDING_NATIVE_STATE_KEY) ?? null;
    storage?.removeItem(PENDING_NATIVE_STATE_KEY);
    return value;
  } catch {
    return null;
  }
}

export function peekPendingNativeState(storage: StorageLike | null = defaultStorage()): string | null {
  try {
    return storage?.getItem(PENDING_NATIVE_STATE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function savePendingWebState(state: string, storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(PENDING_WEB_STATE_KEY, state);
  } catch {
    // Ignore
  }
}

export function takePendingWebState(storage: StorageLike | null = defaultStorage()): string | null {
  try {
    const value = storage?.getItem(PENDING_WEB_STATE_KEY) ?? null;
    storage?.removeItem(PENDING_WEB_STATE_KEY);
    return value;
  } catch {
    return null;
  }
}

export function peekPendingWebState(storage: StorageLike | null = defaultStorage()): string | null {
  try {
    return storage?.getItem(PENDING_WEB_STATE_KEY) ?? null;
  } catch {
    return null;
  }
}
