import { describe, expect, test } from "bun:test";
import {
  aggregateVolumeAcrossWorkouts,
  calculateOneRepMax,
  calculatePersonalRecords,
  calculateStrengthProgress,
  calculateStreak,
  calculateVolumeByExercise,
  calculateWorkoutSummary,
  generateWarmupSets,
  getLast7DaysActivity,
  workoutsToCsv,
} from "./workoutCalculations";
import { importAnyWorkoutData } from "./fileUtils";
import { appSettingsSchema } from "@/models/workout";
import type { KineticVault, Workout } from "@/models/workout";

const sampleWorkouts: Workout[] = [
  {
    id: "w1",
    date: "2026-12-17",
    name: "Push 1",
    unit: "kg",
    exercises: [
      {
        id: "e1",
        name: "Bench Press",
        sets: [
          { id: "s1", weight: 80, reps: 5, rir: 2, rpe: 8, completed: true },
          { id: "s2", weight: 80, reps: 5, rir: 1, rpe: 9, completed: false },
        ],
      },
    ],
  },
  {
    id: "w2",
    date: "2026-12-18",
    name: "Push, Heavy",
    unit: "kg",
    notes: 'Said "felt great"',
    exercises: [
      {
        id: "e2",
        name: "Bench Press",
        sets: [{ id: "s3", weight: 90, reps: 5, rir: 1, rpe: 9, completed: true }],
      },
    ],
  },
];

describe("workout analytics helpers", () => {
  test("calculateWorkoutSummary aggregates sets, reps, volume, and top e1RM", () => {
    const summary = calculateWorkoutSummary(sampleWorkouts[0]);
    expect(summary.exerciseCount).toBe(1);
    expect(summary.totalSets).toBe(2);
    expect(summary.completedSets).toBe(1);
    expect(summary.totalReps).toBe(10);
    expect(summary.totalVolume).toBe(800);
    expect(summary.topOneRepMax).toBe(90);
    expect(summary.topOneRepMaxExercise).toBe("Bench Press");
  });

  test("calculateStrengthProgress returns chronological e1RM points", () => {
    const points = calculateStrengthProgress(sampleWorkouts, "bench press");
    expect(points).toHaveLength(2);
    expect(points[0].date).toBe("2026-12-17");
    expect(points[0].e1rm).toBe(90);
    expect(points[1].date).toBe("2026-12-18");
    expect(points[1].topWeight).toBe(90);
    expect(points[1].e1rm).toBe(101.3);
  });

  test("calculatePersonalRecords finds best e1RM, heaviest set, and totals", () => {
    const prs = calculatePersonalRecords(sampleWorkouts);
    expect(prs.bestE1rm).toBe(101.3);
    expect(prs.bestE1rmExercise).toBe("Bench Press");
    expect(prs.heaviestWeight).toBe(90);
    expect(prs.totalVolume).toBe(1250);
    expect(prs.totalSets).toBe(3);
    expect(prs.totalWorkouts).toBe(2);
  });

  test("calculateStreak and getLast7DaysActivity use local calendar dates", () => {
    const ref = new Date(2026, 11, 19, 12, 0, 0); // Dec 19, 2026
    expect(calculateStreak(sampleWorkouts, ref)).toBe(2); // Dec 18 + Dec 17

    const last7 = getLast7DaysActivity(sampleWorkouts, ref);
    expect(last7).toHaveLength(7);
    expect(last7[5].done).toBe(true); // Dec 18
    expect(last7[4].done).toBe(true); // Dec 17
    expect(last7[6].done).toBe(false); // Dec 19
  });

  test("workoutsToCsv escapes commas and quotes properly", () => {
    const csv = workoutsToCsv(sampleWorkouts, "kg");
    const lines = csv.split("\n");
    expect(lines[0]).toBe("date,workout_name,exercise,set_number,weight,unit,reps,rir,rpe,completed,notes");
    expect(lines[3]).toContain('"Push, Heavy"');
    expect(lines[3]).toContain('"Said ""felt great"""');
  });

  test("generateWarmupSets supports custom 2.5 rounding increment", () => {
    const sets = generateWarmupSets(100, 2.5);
    expect(sets.map((s) => s.weight)).toEqual([40, 60, 80, 90]);

    const finer = generateWarmupSets(87.5, 2.5);
    expect(finer.map((s) => s.weight)).toEqual([35, 52.5, 70, 80]);
  });

  test("converts mixed kg and lb workouts into targetUnit for charts, PRs, volume, and 1RM", () => {
    const mixed: Workout[] = [
      {
        id: "kg-day",
        date: "2026-12-10",
        name: "Push kg",
        unit: "kg",
        exercises: [
          {
            id: "ex1",
            name: "Bench Press",
            sets: [{ id: "s1", weight: 100, reps: 5, completed: true }],
          },
        ],
      },
      {
        id: "lb-day",
        date: "2026-12-12",
        name: "Push lb",
        unit: "lb",
        exercises: [
          {
            id: "ex2",
            name: "Bench Press",
            sets: [{ id: "s2", weight: 225, reps: 5, completed: true }],
          },
        ],
      },
    ];

    const pointsLb = calculateStrengthProgress(mixed, "bench press", "lb");
    expect(pointsLb.map((p) => p.topWeight)).toEqual([220.5, 225]);
    expect(pointsLb[0].totalVolume).toBe(1102.5);

    const prsLb = calculatePersonalRecords(mixed, "lb");
    expect(prsLb.heaviestWeight).toBe(225);
    expect(prsLb.totalVolume).toBe(2228);

    const volKg = aggregateVolumeAcrossWorkouts(mixed, "kg");
    expect(volKg[0].totalVolume).toBe(1010);

    expect(calculateVolumeByExercise(mixed[0], "lb")[0].totalVolume).toBe(1102.5);
    expect(calculateOneRepMax(mixed[0].exercises[0], "kg", "lb")).toBeCloseTo(248.0625, 4);
  });
});

describe("importAnyWorkoutData", () => {
  test("detects single workout JSON", () => {
    const res = importAnyWorkoutData(JSON.stringify(sampleWorkouts[0]));
    expect(res.kind).toBe("workout");
    if (res.kind === "workout") {
      expect(res.workout.id).toBe("w1");
    }
  });

  test("detects full KineticVault backup JSON", () => {
    const vault: KineticVault = {
      schemaVersion: 1,
      exportedAt: "2026-12-19T10:00:00.000Z",
      workouts: sampleWorkouts,
      deleted: [],
    };
    const res = importAnyWorkoutData(JSON.stringify(vault));
    expect(res.kind).toBe("vault");
    if (res.kind === "vault") {
      expect(res.vault.workouts).toHaveLength(2);
    }
  });

  test("returns invalid for malformed or unknown JSON", () => {
    expect(importAnyWorkoutData("not json").kind).toBe("invalid");
    expect(importAnyWorkoutData('{"foo":"bar"}').kind).toBe("invalid");
    expect(importAnyWorkoutData("").kind).toBe("invalid");
  });
});

describe("appSettingsSchema", () => {
  test("remains backward compatible with legacy minimal settings", () => {
    const parsed = appSettingsSchema.safeParse({ unit: "kg", autoSync: true });
    expect(parsed.success).toBe(true);
  });

  test("accepts extended training and timer preferences", () => {
    const parsed = appSettingsSchema.safeParse({
      unit: "lb",
      autoSync: false,
      defaultRestSeconds: 120,
      autoStartTimer: true,
      timerSound: true,
      timerHaptics: false,
      warmupRounding: 2.5,
    });
    expect(parsed.success).toBe(true);
  });
});
