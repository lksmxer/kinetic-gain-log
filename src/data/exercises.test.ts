import { describe, expect, test } from "bun:test";
import {
  EXERCISE_LIBRARY,
  filterExercisePickerItems,
  MUSCLE_CATEGORIES,
} from "./exercises";

describe("exercise library", () => {
  test("contains unique exercise names across all muscle categories", () => {
    const keys = EXERCISE_LIBRARY.map((entry) => entry.name.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
    for (const cat of MUSCLE_CATEGORIES) {
      expect(EXERCISE_LIBRARY.some((e) => e.category === cat)).toBe(true);
    }
    expect(EXERCISE_LIBRARY.length).toBeGreaterThan(350);
  });

  test("includes representative exercises from all sections and defaults", () => {
    const names = new Set(EXERCISE_LIBRARY.map((e) => e.name));
    for (const expected of [
      "Bench Press",
      "Incline Barbell Press",
      "Smith Machine Reverse Grip Bench Press",
      "Turkish Get-Up",
      "Bayesian Curl",
      "Tate Press",
      "Nordic Hamstring Eccentric",
      "Back Squat",
      "Trap Bar Deadlift With Low Handles",
      "Hip Thrust With Band Around Knees",
      "Copenhagen Plank",
      "Donkey Calf Raise",
      "Farmers Walk",
      "Barbell Wrist Extension",
      "Lying Neck Curl",
      "Rowing Machine",
      "Stationary Bike",
    ]) {
      expect(names.has(expected)).toBe(true);
    }
  });

  test("merges custom and recent exercises and filters by category and query", () => {
    const custom = [{ name: "Belt Squat Cable Hold", category: "legs" as const }];
    const allCustom = filterExercisePickerItems(["Bench Press"], custom, "", "custom");
    expect(allCustom.map((i) => i.name)).toEqual(["Belt Squat Cable Hold"]);
    expect(allCustom[0].isCustom).toBe(true);

    const legsMatch = filterExercisePickerItems(["Bench Press"], custom, "cable hold", "legs");
    expect(legsMatch.map((i) => i.name)).toEqual(["Belt Squat Cable Hold"]);

    const recentMatch = filterExercisePickerItems(["Bench Press"], custom, "", "recent");
    expect(recentMatch.map((i) => i.name)).toEqual(["Bench Press"]);
    expect(recentMatch[0].tag).toBe("Recent");
  });
});
