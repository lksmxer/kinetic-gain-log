import { describe, expect, test } from "bun:test";
import { isValidAppRoute, resolveInitialRoute } from "./navigation";

describe("navigation helpers", () => {
  test("defaults to landing when no hash or stored view exists", () => {
    expect(resolveInitialRoute("", null)).toEqual({
      initialEntry: "/",
      shouldClearHash: false,
    });
    expect(resolveInitialRoute("", null, true)).toEqual({
      initialEntry: "/log",
      shouldClearHash: false,
    });
  });

  test("restores a valid stored view on same-tab reload", () => {
    expect(resolveInitialRoute("", "/progress")).toEqual({
      initialEntry: "/progress",
      shouldClearHash: false,
    });
    expect(isValidAppRoute("/settings")).toBe(true);
    expect(isValidAppRoute("/data")).toBe(true);
  });

  test("falls back to landing when stored view is invalid", () => {
    expect(resolveInitialRoute("", "/auth-callback")).toEqual({
      initialEntry: "/",
      shouldClearHash: false,
    });
    expect(resolveInitialRoute("", "/unknown-route")).toEqual({
      initialEntry: "/",
      shouldClearHash: false,
    });
  });

  test("honors legacy or PWA hash entries and clears the URL hash", () => {
    expect(resolveInitialRoute("#/log", "/settings")).toEqual({
      initialEntry: "/log",
      shouldClearHash: true,
    });
  });

  test("preserves Android OAuth callback hash and query parameters", () => {
    const hash = "#/auth-callback?client_id=abc&state=1234567890abcdef";
    expect(resolveInitialRoute(hash, "/log")).toEqual({
      initialEntry: "/auth-callback?client_id=abc&state=1234567890abcdef",
      shouldClearHash: false,
    });
  });
});
