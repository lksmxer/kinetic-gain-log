import { expect, test } from "bun:test";
import {
  clearDriveToken,
  loadDriveToken,
  peekPendingNativeState,
  saveDriveToken,
  savePendingNativeState,
  takePendingNativeState,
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
