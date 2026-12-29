import { describe, expect, test } from "bun:test";
import { calculateWeeklyMuscleVolume } from "./muscleVolume";
import type { Workout } from "@/models/workout";

const makeWorkout = (id: string, date: string, exercises: Workout["exercises"]): Workout => ({
  id,
  date,
  name: `Session ${id}`,
  notes: "",
  unit: "kg",
  exercises,
});

describe("calculateWeeklyMuscleVolume", () => {
  const ref = new Date(2026, 11, 29, 12, 0, 0); // 2026-12-29

  test("groups working sets by muscle, excludes warm-ups, respects window, and applies custom overrides", () => {
    const workouts: Workout[] = [
      makeWorkout("recent", "2026-12-28", [
        {
          id: "e1",
          name: "Bench Press",
          notes: "",
          sets: [
            { id: "w1", weight: 40, reps: 10, isWarmup: true, completed: true },
            { id: "s1", weight: 80, reps: 5, completed: true },
            { id: "s2", weight: 80, reps: 5, completed: true },
          ],
        },
        {
          id: "e2",
          name: "Cable Crunch",
          notes: "",
          sets: [{ id: "s3", weight: 30, reps: 12, completed: true }],
        },
        {
          id: "e3",
          name: "My Secret Press",
          notes: "",
          sets: [{ id: "s4", weight: 50, reps: 8, completed: true }],
        },
        {
          id: "e4",
          name: "Unknown Lift",
          notes: "",
          sets: [{ id: "s5", weight: 20, reps: 10, completed: true }],
        },
      ]),
      makeWorkout("older", "2026-12-10", [
        {
          id: "e5",
          name: "Squat",
          notes: "",
          sets: [
            { id: "s6", weight: 120, reps: 5, completed: true },
            { id: "s7", weight: 120, reps: 5, completed: true },
          ],
        },
      ]),
    ];

    const custom = [{ name: "My Secret Press", category: "chest" as const }];
    const weekly = calculateWeeklyMuscleVolume(workouts, custom, 7, ref);
    expect(weekly.activeWorkoutsCount).toBe(1);
    expect(weekly.totalWorkingSets).toBe(5);
    expect(weekly.rows.map((r) => [r.category, r.workingSets])).toEqual([
      ["chest", 3],
      ["abs", 1],
      ["other", 1],
    ]);

    const monthly = calculateWeeklyMuscleVolume(workouts, custom, 30, ref);
    expect(monthly.activeWorkoutsCount).toBe(2);
    expect(monthly.totalWorkingSets).toBe(7);
    expect(monthly.rows.find((r) => r.category === "legs")?.workingSets).toBe(2);
  });
});
