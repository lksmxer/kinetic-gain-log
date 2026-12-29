import { expect, test, describe } from "bun:test";
import {
  cn,
  createId,
  formatIsoDate,
  formatShortDateTime,
  formatWeekdayInitial,
  subtractDays,
} from "./utils";

describe("cn", () => {
  test("concatenates basic strings", () => {
    expect(cn("a", "b")).toBe("a b");
    expect(cn("btn", "primary")).toBe("btn primary");
  });

  test("handles conditional classes", () => {
    const isB = true;
    const isC = false;
    const extra: string | undefined = undefined;
    expect(cn("a", isB && "b", isC && "c")).toBe("a b");
    expect(cn("base", extra && "extra", "always")).toBe("base always");
  });

  test("merges tailwind classes correctly", () => {
    // twMerge should handle conflicts
    expect(cn("px-2 py-2", "p-4")).toBe("p-4");
    expect(cn("bg-red-500", "bg-blue-500")).toBe("bg-blue-500");
    expect(cn("text-sm", "text-lg")).toBe("text-lg");
  });

  test("handles falsy values", () => {
    expect(cn("a", null, undefined, false, "")).toBe("a");
  });

  test("supports arrays and objects", () => {
    expect(cn(["a", "b"], { c: true, d: false })).toBe("a b c");
    expect(cn({ "bg-red-500": true, "text-white": true }, "p-4")).toBe("bg-red-500 text-white p-4");
  });

  test("handles complex nesting", () => {
    expect(cn("a", ["b", ["c", { d: true }]])).toBe("a b c d");
  });
});

describe("createId", () => {
  test("returns unique UUID v4 strings", () => {
    const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const a = createId();
    const b = createId();
    expect(a).toMatch(uuidV4);
    expect(b).toMatch(uuidV4);
    expect(a).not.toBe(b);
  });
});

describe("date helpers", () => {
  test("formatIsoDate formats local calendar YYYY-MM-DD", () => {
    expect(formatIsoDate(new Date(2026, 0, 5, 9, 30))).toBe("2026-01-05");
    expect(formatIsoDate(new Date(2026, 11, 29, 23, 59))).toBe("2026-12-29");
  });

  test("subtractDays shifts local calendar days across boundaries without mutating input", () => {
    const start = new Date(2026, 0, 2, 12, 0);
    const shifted = subtractDays(start, 3);
    expect(formatIsoDate(start)).toBe("2026-01-02");
    expect(formatIsoDate(shifted)).toBe("2025-12-30");
    expect(formatIsoDate(subtractDays(new Date(2026, 2, 1, 12, 0), 1))).toBe("2026-02-28");
  });

  test("formatShortDateTime formats MMM d, yyyy · HH:mm", () => {
    expect(formatShortDateTime(new Date(2026, 0, 5, 7, 4))).toBe("Jan 5, 2026 · 07:04");
    expect(formatShortDateTime(new Date(2026, 11, 29, 18, 35))).toBe("Dec 29, 2026 · 18:35");
  });

  test("formatWeekdayInitial returns single-letter weekday", () => {
    expect(formatWeekdayInitial(new Date(2026, 11, 27))).toBe("S");
    expect(formatWeekdayInitial(new Date(2026, 11, 28))).toBe("M");
    expect(formatWeekdayInitial(new Date(2026, 11, 29))).toBe("T");
  });
});
