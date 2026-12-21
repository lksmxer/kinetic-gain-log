// Native (Android APK) and mobile web Google sign-in bridge.
// Inside the Capacitor WebView the page origin is https://localhost, which Google rejects
// (origin_mismatch) and which cannot host OAuth popups. Instead we open Google's OAuth page
// directly in the system browser, return through the hosted auth-callback.html page, and
// hand the short-lived token back via a deep link (APK) or URL fragment (mobile web/PWA).
// The token is cached locally until it expires (see driveSession.ts).

import { DRIVE_SCOPE } from "@/lib/googleDrive";
import {
  peekPendingNativeState,
  savePendingNativeState,
  savePendingWebState,
  takePendingNativeState,
  takePendingWebState,
} from "@/lib/driveSession";

export const HOSTED_ORIGIN = "https://lksmxer.github.io";
export const HOSTED_BASE_PATH = "/kinetic-gain-log";
export const HOSTED_APP_URL = `${HOSTED_ORIGIN}${HOSTED_BASE_PATH}/`;
export const HOSTED_AUTH_CALLBACK_URL = `${HOSTED_APP_URL}auth-callback.html`;
export const NATIVE_REDIRECT_SCHEME = "com.lksmxer.kineticlog";
export const NATIVE_REDIRECT_URI = `${NATIVE_REDIRECT_SCHEME}://oauth`;

const GOOGLE_OAUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";

export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface GoogleOAuthUrlOptions {
  clientId: string;
  state: string;
  redirectUri?: string;
  loginHint?: string;
  prompt?: "" | "select_account" | "consent";
}

export function buildGoogleOAuthUrl(options: GoogleOAuthUrlOptions): string {
  const params = new URLSearchParams({
    client_id: options.clientId.trim(),
    redirect_uri: options.redirectUri ?? HOSTED_AUTH_CALLBACK_URL,
    response_type: "token",
    scope: DRIVE_SCOPE,
    include_granted_scopes: "true",
    state: options.state,
  });
  if (options.loginHint) {
    params.set("login_hint", options.loginHint);
  }
  if (options.prompt) {
    params.set("prompt", options.prompt);
  }
  return `${GOOGLE_OAUTH_ENDPOINT}?${params.toString()}`;
}

export function buildRedirectUrl(token: { accessToken: string; expiresIn: number }, state: string): string {
  const frag = new URLSearchParams({
    access_token: token.accessToken,
    expires_in: String(token.expiresIn),
    state,
  });
  return `${NATIVE_REDIRECT_URI}#${frag.toString()}`;
}

export function buildErrorRedirectUrl(message: string, state: string): string {
  const frag = new URLSearchParams({ error: message, state });
  return `${NATIVE_REDIRECT_URI}#${frag.toString()}`;
}

export type ParsedRedirect =
  | { ok: true; accessToken: string; expiresAt: number }
  | { ok: false; error: string };

/** Parses an OAuth response fragment; returns null when state is missing or mismatches. */
export function parseOAuthFragment(
  fragment: string,
  expectedState: string,
  now: number = Date.now()
): ParsedRedirect | null {
  const raw = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  if (!raw || !expectedState) return null;
  const p = new URLSearchParams(raw);
  if (p.get("state") !== expectedState) return null;
  const error = p.get("error");
  if (error) return { ok: false, error };
  const accessToken = p.get("access_token");
  if (!accessToken) return { ok: false, error: "No access token returned." };
  const expires = Number(p.get("expires_in")) || 3600;
  return { ok: true, accessToken, expiresAt: now + expires * 1000 };
}

/** Parses the deep link; returns null when it is not our OAuth redirect or state mismatches. */
export function parseRedirect(url: string, expectedState: string, now: number = Date.now()): ParsedRedirect | null {
  if (!url.startsWith(`${NATIVE_REDIRECT_URI}`)) return null;
  const hashIdx = url.indexOf("#");
  if (hashIdx < 0) return null;
  return parseOAuthFragment(url.slice(hashIdx + 1), expectedState, now);
}

export function canUseHostedOAuthRedirect(loc?: Pick<Location, "origin" | "pathname">): boolean {
  const target = loc ?? (typeof window !== "undefined" ? window.location : undefined);
  if (!target) return false;
  return target.origin === HOSTED_ORIGIN && target.pathname.startsWith(HOSTED_BASE_PATH);
}

export function isNativeApp(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function shouldPreferWebRedirect(): boolean {
  if (typeof window === "undefined" || isNativeApp() || !canUseHostedOAuthRedirect()) return false;
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent);
  return isStandalone || isCoarsePointer || isMobileUa;
}

export function startWebOAuthRedirect(
  clientId: string,
  options?: { loginHint?: string; prompt?: "" | "select_account" }
): void {
  const state = `web-${createNonce()}`;
  savePendingWebState(state);
  const url = buildGoogleOAuthUrl({
    clientId,
    state,
    loginHint: options?.loginHint,
    prompt: options?.prompt,
  });
  window.location.assign(url);
}

export function consumeWebOAuthRedirect(): ParsedRedirect | null {
  if (typeof window === "undefined") return null;
  const rawHash = window.location.hash;
  if (!rawHash || !new URLSearchParams(rawHash.slice(1)).has("oauth_return")) return null;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  const expectedState = takePendingWebState() ?? "";
  return parseOAuthFragment(rawHash, expectedState);
}

export interface NativeTokenOptions {
  loginHint?: string;
  prompt?: "" | "select_account";
  timeoutMs?: number;
}

export async function requestDriveTokenNative(
  clientId: string,
  options: NativeTokenOptions = {}
): Promise<{ accessToken: string; expiresAt: number }> {
  const timeoutMs = options.timeoutMs ?? 5 * 60 * 1000;
  const [{ App }, { Browser }] = await Promise.all([
    import("@capacitor/app"),
    import("@capacitor/browser"),
  ]);
  const state = `apk-${createNonce()}`;
  // Kept in storage so the return link can still be validated if Android restarts the app
  savePendingNativeState(state);

  return new Promise((resolve, reject) => {
    let done = false;
    let removeUrlListener: (() => void) | null = null;
    let removeBrowserListener: (() => void) | null = null;
    let cancelTimer: number | null = null;
    const timer = window.setTimeout(() => finish(new Error("Google sign-in timed out.")), timeoutMs);

    const finish = (result: { accessToken: string; expiresAt: number } | Error) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      if (cancelTimer !== null) window.clearTimeout(cancelTimer);
      removeUrlListener?.();
      removeBrowserListener?.();
      takePendingNativeState();
      void Browser.close().catch(() => undefined);
      if (result instanceof Error) reject(result);
      else resolve(result);
    };

    void App.addListener("appUrlOpen", (event) => {
      const parsed = parseRedirect(event.url, state);
      if (!parsed) return;
      if (parsed.ok) finish({ accessToken: parsed.accessToken, expiresAt: parsed.expiresAt });
      else finish(new Error(parsed.error));
    }).then((handle) => {
      removeUrlListener = () => void handle.remove();
      if (done) removeUrlListener();
    });

    void Browser.addListener("browserFinished", () => {
      if (done || cancelTimer !== null) return;
      // Short grace delay lets a legitimate appUrlOpen deep link win the race.
      cancelTimer = window.setTimeout(() => finish(new Error("Sign-in cancelled.")), 1000);
    }).then((handle) => {
      removeBrowserListener = () => void handle.remove();
      if (done) removeBrowserListener();
    });

    const url = buildGoogleOAuthUrl({
      clientId,
      state,
      loginHint: options.loginHint,
      prompt: options.prompt,
    });
    Browser.open({ url }).catch((e: unknown) =>
      finish(e instanceof Error ? e : new Error("Could not open the browser."))
    );
  });
}

/**
 * Cold-start recovery: if Android killed the app while the user was in the browser, the
 * return link relaunches it and the original promise is gone. Pick the token up from the launch URL.
 */
export async function recoverNativeRedirect(): Promise<ParsedRedirect | null> {
  if (!isNativeApp()) return null;
  const state = peekPendingNativeState();
  if (!state) return null;
  const { App } = await import("@capacitor/app");
  const launch = await App.getLaunchUrl().catch(() => undefined);
  if (!launch?.url) return null;
  const parsed = parseRedirect(launch.url, state);
  if (parsed) takePendingNativeState();
  return parsed;
}
