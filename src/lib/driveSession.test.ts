import { expect, test } from "bun:test";
import {
  clearDriveHint,
  clearDriveToken,
  loadDriveHint,
  loadDriveToken,
  peekPendingNativeState,
  peekPendingWebState,
  saveDriveHint,
  saveDriveToken,
  savePendingNativeState,
  savePendingWebState,
  takePendingNativeState,
  takePendingWebState,
} from "./driveSession";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

test("round-trips a valid token", () => {
  const s = memoryStorage();
  saveDriveToken({ accessToken: "abc", expiresAt: 10_000_000 }, s);
  expect(loadDriveToken(s, 1_000)).toEqual({ accessToken: "abc", expiresAt: 10_000_000 });
});

test("drops tokens that are expired or about to expire", () => {
  const s = memoryStorage();
  saveDriveToken({ accessToken: "abc", expiresAt: 100_000 }, s);
  expect(loadDriveToken(s, 50_000)).toBeNull();
  expect(s.getItem("kinetic-drive-session")).toBeNull();
});

test("ignores malformed data and clears it", () => {
  const s = memoryStorage();
  s.setItem("kinetic-drive-session", JSON.stringify({ accessToken: 5 }));
  expect(loadDriveToken(s, 0)).toBeNull();
  s.setItem("kinetic-drive-session", "{not json");
  expect(loadDriveToken(s, 0)).toBeNull();
});

test("clearDriveToken removes the session", () => {
  const s = memoryStorage();
  saveDriveToken({ accessToken: "abc", expiresAt: 10_000_000 }, s);
  clearDriveToken(s);
  expect(loadDriveToken(s, 0)).toBeNull();
});

test("pending native state is consumed once", () => {
  const s = memoryStorage();
  savePendingNativeState("deadbeefdeadbeef", s);
  expect(peekPendingNativeState(s)).toBe("deadbeefdeadbeef");
  expect(takePendingNativeState(s)).toBe("deadbeefdeadbeef");
  expect(takePendingNativeState(s)).toBeNull();
});

test("round-trips and clears drive account hint", () => {
  const s = memoryStorage();
  saveDriveHint({ emailAddress: "user@example.com", displayName: "Alex" }, s);
  expect(loadDriveHint(s)).toEqual({ emailAddress: "user@example.com", displayName: "Alex" });
  clearDriveHint(s);
  expect(loadDriveHint(s)).toBeNull();
});

test("pending web state is consumed once", () => {
  const s = memoryStorage();
  savePendingWebState("web-0123456789abcdef", s);
  expect(peekPendingWebState(s)).toBe("web-0123456789abcdef");
  expect(takePendingWebState(s)).toBe("web-0123456789abcdef");
  expect(takePendingWebState(s)).toBeNull();
});
