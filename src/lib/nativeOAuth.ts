// Native (Android APK) Google sign-in bridge.
// Inside the Capacitor WebView the page origin is https://localhost, which Google rejects
// (origin_mismatch) and which cannot host OAuth popups. Instead we run GIS on the hosted web
// origin in the system browser, then return the short-lived token via a deep link.
// Tokens are only ever held in memory.

export const HOSTED_APP_URL = "https://lksmxer.github.io/kinetic-gain-log/";
export const NATIVE_REDIRECT_SCHEME = "com.lksmxer.kineticlog";
export const NATIVE_REDIRECT_URI = `${NATIVE_REDIRECT_SCHEME}://oauth`;

export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildAuthStartUrl(clientId: string, state: string, base: string = HOSTED_APP_URL): string {
  const params = new URLSearchParams({ client_id: clientId, state });
  return `${base}#/auth-callback?${params.toString()}`;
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

/** Parses the deep link; returns null when it is not our OAuth redirect or state mismatches. */
export function parseRedirect(url: string, expectedState: string, now: number = Date.now()): ParsedRedirect | null {
  if (!url.startsWith(`${NATIVE_REDIRECT_URI}`)) return null;
  const hashIdx = url.indexOf("#");
  if (hashIdx < 0) return null;
  const p = new URLSearchParams(url.slice(hashIdx + 1));
  if (!expectedState || p.get("state") !== expectedState) return null;
  const error = p.get("error");
  if (error) return { ok: false, error };
  const accessToken = p.get("access_token");
  if (!accessToken) return { ok: false, error: "No access token returned." };
  const expires = Number(p.get("expires_in")) || 3600;
  return { ok: true, accessToken, expiresAt: now + expires * 1000 };
}

export function isNativeApp(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export async function requestDriveTokenNative(
  clientId: string,
  timeoutMs: number = 5 * 60 * 1000
): Promise<{ accessToken: string; expiresAt: number }> {
  const [{ App }, { Browser }] = await Promise.all([
    import("@capacitor/app"),
    import("@capacitor/browser"),
  ]);
  const state = createNonce();

  return new Promise((resolve, reject) => {
    let done = false;
    let removeListener: (() => void) | null = null;
    const timer = window.setTimeout(() => finish(new Error("Google sign-in timed out.")), timeoutMs);

    const finish = (result: { accessToken: string; expiresAt: number } | Error) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      removeListener?.();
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
      removeListener = () => void handle.remove();
      if (done) removeListener();
    });

    Browser.open({ url: buildAuthStartUrl(clientId, state) }).catch((e: unknown) =>
      finish(e instanceof Error ? e : new Error("Could not open the browser."))
    );
  });
}
