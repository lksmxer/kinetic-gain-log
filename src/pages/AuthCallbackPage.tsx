import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { requestDriveAccessToken, waitForGis } from "@/lib/googleDrive";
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

  const invalid = !clientId || !/^[a-f0-9]{16,64}$/.test(state);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!(await waitForGis(5000))) throw new Error("Google Identity Services could not load.");
      const token = await requestDriveAccessToken(clientId, "select_account");
      const expiresIn = Math.max(60, Math.round((token.expiresAt - Date.now()) / 1000));
      setDone(true);
      window.location.href = buildRedirectUrl({ accessToken: token.accessToken, expiresIn }, state);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sign-in failed.";
      setError(msg);
      window.location.href = buildErrorRedirectUrl(msg, state);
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
          <p className="type-body-sm text-ink-muted">Signed in. Returning to KineticLog...</p>
        ) : (
          <>
            <p className="type-body-sm text-ink-muted">
              Continue with Google to let KineticLog sync its own backup file. Only files KineticLog creates are accessible.
            </p>
            <button
              type="button"
              onClick={start}
              disabled={busy}
              className="w-full h-[44px] rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition disabled:opacity-60"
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
      </div>
    </main>
  );
}
