import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isGisAvailable, requestDriveAccessToken, waitForGis } from "@/lib/googleDrive";
import { buildErrorRedirectUrl, buildRedirectUrl } from "@/lib/nativeOAuth";

// Hosted-origin page opened by the Android app in the system browser.
// It runs Google sign-in on the registered web origin, then hands the token back via deep link.
export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const clientId = params.get("client_id") ?? "";
  const state = params.get("state") ?? "";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returnUrl, setReturnUrl] = useState<string | null>(null);
  const [gisReady, setGisReady] = useState(isGisAvailable());

  // Load GIS before the tap so the Google popup opens inside the user gesture.
  // Mobile browsers block popups that open after an await.
  useEffect(() => {
    if (gisReady) return;
    let active = true;
    void waitForGis(10000).then((ok) => active && setGisReady(ok));
    return () => {
      active = false;
    };
  }, [gisReady]);

  const invalid = !clientId || !/^[a-f0-9]{16,64}$/.test(state);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!isGisAvailable() && !(await waitForGis(5000))) {
        throw new Error("Google Identity Services could not load.");
      }
      const token = await requestDriveAccessToken(clientId, "select_account");
      const expiresIn = Math.max(60, Math.round((token.expiresAt - Date.now()) / 1000));
      const url = buildRedirectUrl({ accessToken: token.accessToken, expiresIn }, state);
      setReturnUrl(url);
      setDone(true);
      // Chrome on Android may block this automatic jump to the app; the button below is the fallback
      window.location.href = url;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sign-in failed.";
      setError(msg);
      setReturnUrl(buildErrorRedirectUrl(msg, state));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[100dvh] flex items-center justify-center p-6 bg-canvas text-ink">
      <div className="max-w-sm w-full m3-card p-6 space-y-4 text-center">
        <h1 className="type-heading-md text-ink">Connect Google Drive</h1>
        {invalid ? (
          <p className="type-body-sm text-ink-muted">
            Invalid sign-in request. Return to the KineticLog app and try again.
          </p>
        ) : done ? (
          <>
            <p className="type-body-sm text-ink-muted">Signed in. If KineticLog does not open by itself, tap below.</p>
            {returnUrl && (
              <a
                href={returnUrl}
                className="flex items-center justify-center w-full h-[44px] rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition-colors"
              >
                Return to KineticLog
              </a>
            )}
          </>
        ) : (
          <>
            <p className="type-body-sm text-ink-muted">
              Continue with Google to let KineticLog sync its own backup file. Only files KineticLog creates are accessible.
            </p>
            <button
              type="button"
              onClick={start}
              disabled={busy}
              className="w-full h-[44px] rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition-colors disabled:opacity-60"
            >
              {busy ? "Waiting for Google..." : "Continue with Google"}
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="type-body-sm text-danger">
            {error}
          </p>
        )}
        {error && returnUrl && !done && (
          <a href={returnUrl} className="block type-button text-primary underline underline-offset-4">
            Back to KineticLog
          </a>
        )}
      </div>
    </main>
  );
}
