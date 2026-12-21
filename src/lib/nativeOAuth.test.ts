import { describe, expect, it } from "bun:test";
import {
  buildErrorRedirectUrl,
  buildGoogleOAuthUrl,
  buildRedirectUrl,
  canUseHostedOAuthRedirect,
  HOSTED_AUTH_CALLBACK_URL,
  parseOAuthFragment,
  parseRedirect,
} from "@/lib/nativeOAuth";

describe("nativeOAuth", () => {
  it("builds a direct Google OAuth URL with optional loginHint and prompt", () => {
    const basic = new URL(buildGoogleOAuthUrl({ clientId: "cid", state: "apk-abc" }));
    expect(basic.origin + basic.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(basic.searchParams.get("client_id")).toBe("cid");
    expect(basic.searchParams.get("redirect_uri")).toBe(HOSTED_AUTH_CALLBACK_URL);
    expect(basic.searchParams.get("response_type")).toBe("token");
    expect(basic.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/drive.file");
    expect(basic.searchParams.get("state")).toBe("apk-abc");
    expect(basic.searchParams.has("login_hint")).toBe(false);
    expect(basic.searchParams.has("prompt")).toBe(false);

    const hinted = new URL(
      buildGoogleOAuthUrl({
        clientId: "cid",
        state: "web-abc",
        loginHint: "user@example.com",
        prompt: "select_account",
      })
    );
    expect(hinted.searchParams.get("login_hint")).toBe("user@example.com");
    expect(hinted.searchParams.get("prompt")).toBe("select_account");
  });

  it("parses OAuth fragments and deep links with apk- and web- prefixes", () => {
    const url = buildRedirectUrl({ accessToken: "tok", expiresIn: 100 }, "apk-st");
    expect(parseRedirect(url, "apk-st", 0)).toEqual({
      ok: true,
      accessToken: "tok",
      expiresAt: 100000,
    });
    expect(parseOAuthFragment("#access_token=w&expires_in=60&state=web-1&oauth_return=1", "web-1", 0)).toEqual({
      ok: true,
      accessToken: "w",
      expiresAt: 60000,
    });
  });

  it("rejects wrong state and foreign urls", () => {
    const url = buildRedirectUrl({ accessToken: "tok", expiresIn: 100 }, "apk-st");
    expect(parseRedirect(url, "apk-other")).toBeNull();
    expect(parseRedirect("https://evil.example/#access_token=x&state=apk-st", "apk-st")).toBeNull();
    expect(parseOAuthFragment("#access_token=tok&state=web-1", "")).toBeNull();
  });

  it("surfaces errors", () => {
    expect(parseRedirect(buildErrorRedirectUrl("denied", "apk-st"), "apk-st")).toEqual({
      ok: false,
      error: "denied",
    });
    expect(parseOAuthFragment("error=access_denied&state=web-1", "web-1")).toEqual({
      ok: false,
      error: "access_denied",
    });
  });

  it("checks whether hosted redirect URI can be used", () => {
    expect(canUseHostedOAuthRedirect({ origin: "https://lksmxer.github.io", pathname: "/kinetic-gain-log/" })).toBe(true);
    expect(canUseHostedOAuthRedirect({ origin: "http://localhost:8080", pathname: "/" })).toBe(false);
    expect(canUseHostedOAuthRedirect({ origin: "https://lksmxer.github.io", pathname: "/other-app/" })).toBe(false);
  });
});
