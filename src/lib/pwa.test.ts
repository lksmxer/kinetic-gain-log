import { describe, expect, test } from "bun:test";
import { shouldRegisterServiceWorker } from "./pwa";

describe("shouldRegisterServiceWorker", () => {
  test("returns true for production web on https and http", () => {
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "https:",
      })
    ).toBe(true);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "http:",
      })
    ).toBe(true);
  });

  test("returns false in dev, native app, missing API, or unsupported protocol", () => {
    expect(
      shouldRegisterServiceWorker({
        isProd: false,
        isNative: false,
        hasServiceWorker: true,
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: true,
        hasServiceWorker: true,
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: false,
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "file:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "capacitor:",
      })
    ).toBe(false);
  });
});
