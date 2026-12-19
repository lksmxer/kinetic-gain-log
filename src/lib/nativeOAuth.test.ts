import { describe, expect, it } from "bun:test";
import { buildAuthStartUrl, buildRedirectUrl, buildErrorRedirectUrl, parseRedirect } from "@/lib/nativeOAuth";

describe("nativeOAuth", () => {
  it("builds the hosted start url", () => {
    const u = buildAuthStartUrl("cid", "abc");
    expect(u).toContain("https://lksmxer.github.io/kinetic-gain-log/#/auth-callback?");
    expect(u).toContain("client_id=cid");
  });
  it("round-trips a token", () => {
    const url = buildRedirectUrl({ accessToken: "tok", expiresIn: 100 }, "st");
    const r = parseRedirect(url, "st", 0);
    expect(r).toEqual({ ok: true, accessToken: "tok", expiresAt: 100000 });
  });
  it("rejects wrong state and foreign urls", () => {
    const url = buildRedirectUrl({ accessToken: "tok", expiresIn: 100 }, "st");
    expect(parseRedirect(url, "other")).toBeNull();
    expect(parseRedirect("https://evil.example/#access_token=x&state=st", "st")).toBeNull();
  });
  it("surfaces errors", () => {
    const r = parseRedirect(buildErrorRedirectUrl("denied", "st"), "st");
    expect(r).toEqual({ ok: false, error: "denied" });
  });
});
