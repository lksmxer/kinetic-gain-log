
import { expect, test, describe } from "bun:test";
import {
  buildExercisePrBaselineMap,
  buildWorkoutSaveSummary,
  calculateOneRepMax,
  calculatePlatesPerSide,
  calculateVolumeByExercise,
  convertWeight,
  detectSetPr,
  generateWarmupSets,
  getExerciseRecentHistory,
} from "./workoutCalculations";
import { Exercise, Workout } from "@/models/workout";

describe("calculateOneRepMax", () => {
  test("should return null for exercise with no sets", () => {
    const exercise = { id: "1", name: "Bench Press", sets: undefined } as unknown as Exercise;
    expect(calculateOneRepMax(exercise)).toBeNull();
  });

  test("should return null for exercise with empty sets", () => {
    const exercise: Exercise = { id: "1", name: "Bench Press", sets: [] };
    expect(calculateOneRepMax(exercise)).toBeNull();
  });

  test("should skip sets with missing weight or reps", () => {
    const exercise: Exercise = {
      id: "1",
      name: "Bench Press",
      sets: [
        { id: "s1", reps: 10, completed: true }, // missing weight
        { id: "s2", weight: 100, reps: 0, completed: true }, // zero reps
        { id: "s3", weight: 0, reps: 10, completed: true }, // zero weight
      ]
    };
    expect(calculateOneRepMax(exercise)).toBeNull();
  });

  test("should find the best set based on weight * reps", () => {
    const exercise: Exercise = {
      id: "1",
      name: "Bench Press",
      sets: [
        { id: "s1", weight: 100, reps: 1, completed: true }, // 100 * 1 = 100
        { id: "s2", weight: 80, reps: 5, completed: true },  // 80 * 5 = 400 (Best)
        { id: "s3", weight: 50, reps: 5, completed: true },  // 50 * 5 = 250
      ]
    };
    // 1RM = 80 * (36 / (37 - 5)) = 80 * (36 / 32) = 80 * 1.125 = 90
    expect(calculateOneRepMax(exercise)).toBe(90);
  });

  test("should handle 1 rep correctly (1RM = weight)", () => {
    const exercise: Exercise = {
      id: "1",
      name: "Bench Press",
      sets: [{ id: "s1", weight: 100, reps: 1, completed: true }]
    };
    expect(calculateOneRepMax(exercise)).toBe(100);
  });

  test("should handle large number of reps (capped at 36)", () => {
    const exercise36: Exercise = {
      id: "1",
      name: "Bench Press",
      sets: [{ id: "s1", weight: 100, reps: 36, completed: true }]
    };
    // 100 * (36 / (37 - 36)) = 3600
    expect(calculateOneRepMax(exercise36)).toBe(3600);

    const exercise40: Exercise = {
      id: "1",
      name: "Bench Press",
      sets: [{ id: "s1", weight: 100, reps: 40, completed: true }]
    };
    // Should still be 3600 because of Math.min(reps, 36)
    expect(calculateOneRepMax(exercise40)).toBe(3600);
  });

  test("should handle floating point weights", () => {
    const exercise: Exercise = {
      id: "1",
      name: "Bench Press",
      sets: [{ id: "s1", weight: 62.5, reps: 5, completed: true }]
    };
    // 62.5 * (36 / 32) = 62.5 * 1.125 = 70.3125
    expect(calculateOneRepMax(exercise)).toBe(70.3125);
  });
});

describe("calculateVolumeByExercise", () => {
  test("should calculate volume correctly for multiple exercises", () => {
    const workout = {
      id: "w1",
      date: "2023-01-01",
      name: "Upper Body",
      exercises: [
        {
          id: "e1",
          name: "Bench Press",
          sets: [
            { id: "s1", weight: 100, reps: 5, completed: true },
            { id: "s2", weight: 100, reps: 5, completed: true },
          ]
        },
        {
          id: "e2",
          name: "Rows",
          sets: [
            { id: "s3", weight: 80, reps: 10, completed: true },
          ]
        }
      ]
    } as unknown as Workout;

    const volumeData = calculateVolumeByExercise(workout);

    expect(volumeData).toHaveLength(2);
    expect(volumeData[0]).toEqual({
      exerciseName: "Bench Press",
      totalVolume: 1000,
      setCount: 2,
      totalReps: 10
    });
    expect(volumeData[1]).toEqual({
      exerciseName: "Rows",
      totalVolume: 800,
      setCount: 1,
      totalReps: 10
    });
  });

  test("should use default name for unnamed exercise", () => {
    const workout = {
      id: "w1",
      exercises: [{ id: "e1", sets: [] }]
    } as unknown as Workout;
    const volumeData = calculateVolumeByExercise(workout);
    expect(volumeData[0].exerciseName).toBe("Unnamed Exercise");
  });

  test("should return empty array for workout with no exercises", () => {
    const workout = { id: "w1", exercises: [] } as unknown as Workout;
    const volumeData = calculateVolumeByExercise(workout);
    expect(volumeData).toHaveLength(0);
  });

  test("should ignore sets with missing weight or reps", () => {
    const workout = {
      id: "w1",
      exercises: [
        {
          id: "e1",
          name: "Squat",
          sets: [
            { id: "s1", weight: 100, reps: 5, completed: true },
            { id: "s2", reps: 5, completed: true }, // missing weight
            { id: "s3", weight: 100, completed: true }, // missing reps
            { id: "s4", weight: 0, reps: 5, completed: true }, // zero weight
            { id: "s5", weight: 100, reps: 0, completed: true }, // zero reps
          ]
        }
      ]
    } as unknown as Workout;
    const volumeData = calculateVolumeByExercise(workout);
    expect(volumeData).toHaveLength(1);
    expect(volumeData[0]).toEqual({
      exerciseName: "Squat",
      totalVolume: 500, // Only the first set is counted (100 * 5)
      setCount: 1,
      totalReps: 5
    });
  });

  test("should handle missing sets array on an exercise", () => {
    const workout = {
      id: "w1",
      exercises: [{ id: "e1", name: "Deadlift" }]
    } as unknown as Workout;
    const volumeData = calculateVolumeByExercise(workout);
    expect(volumeData).toHaveLength(1);
    expect(volumeData[0]).toEqual({
      exerciseName: "Deadlift",
      totalVolume: 0,
      setCount: 0,
      totalReps: 0
    });
  });
});

describe("generateWarmupSets", () => {
  test("should generate correct warmup sets based on percentages", () => {
    const warmupSets = generateWarmupSets(100);

    // Percentages: 0.4, 0.6, 0.8, 0.9
    // Expected weights: 40, 60, 80, 90 (rounded to nearest 5)
    expect(warmupSets).toHaveLength(4);
    expect(warmupSets[0].weight).toBe(40);
    expect(warmupSets[1].weight).toBe(60);
    expect(warmupSets[2].weight).toBe(80);
    expect(warmupSets[3].weight).toBe(90);
  });

  test("should round weights to the nearest 5", () => {
    const warmupSets = generateWarmupSets(112);

    // 112 * 0.4 = 44.8 -> 45
    // 112 * 0.6 = 67.2 -> 65
    // 112 * 0.8 = 89.6 -> 90
    // 112 * 0.9 = 100.8 -> 100
    expect(warmupSets[0].weight).toBe(45);
    expect(warmupSets[1].weight).toBe(65);
    expect(warmupSets[2].weight).toBe(90);
    expect(warmupSets[3].weight).toBe(100);
  });

  test("should handle 0 weight", () => {
    const warmupSets = generateWarmupSets(0);
    expect(warmupSets).toHaveLength(4);
    expect(warmupSets[0].weight).toBe(0);
    expect(warmupSets[1].weight).toBe(0);
    expect(warmupSets[2].weight).toBe(0);
    expect(warmupSets[3].weight).toBe(0);
  });

  test("should handle negative weights", () => {
    const warmupSets = generateWarmupSets(-100);
    // Should still calculate mathematically, but could be bounded if desired.
    // Given the current implementation, it returns negative numbers.
    expect(warmupSets[0].weight).toBe(-40);
    expect(warmupSets[1].weight).toBe(-60);
    expect(warmupSets[2].weight).toBe(-80);
    expect(warmupSets[3].weight).toBe(-90);
  });

  test("should handle small weights that round down to 0", () => {
    const warmupSets = generateWarmupSets(5);
    // 5 * 0.4 = 2 -> 0
    // 5 * 0.6 = 3 -> 5
    // 5 * 0.8 = 4 -> 5
    // 5 * 0.9 = 4.5 -> 5
    expect(warmupSets[0].weight).toBe(0);
    expect(warmupSets[1].weight).toBe(5);
    expect(warmupSets[2].weight).toBe(5);
    expect(warmupSets[3].weight).toBe(5);
  });
});

describe("calculatePlatesPerSide", () => {
  test("computes standard kg and lb plates, bar-only, and remainder", () => {
    expect(calculatePlatesPerSide(100, "kg")).toEqual({
      barWeight: 20,
      platesPerSide: [
        { weight: 25, count: 1 },
        { weight: 15, count: 1 },
      ],
      remainder: 0,
    });
    expect(calculatePlatesPerSide(225, "lb")).toEqual({
      barWeight: 45,
      platesPerSide: [{ weight: 45, count: 2 }],
      remainder: 0,
    });
    expect(calculatePlatesPerSide(20, "kg")).toEqual({
      barWeight: 20,
      platesPerSide: [],
      remainder: 0,
    });
    expect(calculatePlatesPerSide(101, "kg").remainder).toBe(1);
  });
});

describe("convertWeight", () => {
  test("converts between kg and lb rounded to 0.25 and preserves same unit", () => {
    expect(convertWeight(100, "kg", "lb")).toBe(220.5);
    expect(convertWeight(225, "lb", "kg")).toBe(102);
    expect(convertWeight(82.5, "kg", "kg")).toBe(82.5);
  });
});

describe("getExerciseRecentHistory", () => {
  const makeWorkout = (
    id: string,
    date: string,
    unit: "kg" | "lb",
    weight: number,
    reps: number,
    name = "Push Day"
  ): Workout => ({
    id,
    date,
    name,
    notes: "",
    unit,
    updatedAt: `${date}T12:00:00Z`,
    exercises: [
      {
        id: `${id}-e1`,
        name: "Bench Press",
        notes: "",
        sets: [
          { id: `${id}-w1`, weight: 40, reps: 10, isWarmup: true, completed: true },
          { id: `${id}-s1`, weight, reps, rir: 2, completed: true },
        ],
      },
    ],
  });

  test("excludes active draft, limits results, converts mixed units, and computes e1RM delta", () => {
    const workouts: Workout[] = [
      makeWorkout("draft", "2026-12-29", "kg", 200, 5),
      makeWorkout("w1", "2026-12-01", "kg", 80, 5),
      makeWorkout("w2", "2026-12-05", "lb", 220.5, 5), // ~100 kg
      makeWorkout("w3", "2026-12-10", "kg", 85, 5),
      makeWorkout("w4", "2026-12-15", "kg", 87.5, 5),
      makeWorkout("w5", "2026-12-20", "kg", 90, 5),
      makeWorkout("w6", "2026-12-25", "kg", 92.5, 5),
    ];

    const summary = getExerciseRecentHistory(workouts, "bench press", "kg", "draft", 5);
    expect(summary.sessions.map((s) => s.workoutId)).toEqual(["w6", "w5", "w4", "w3", "w2"]);
    expect(summary.sessions[0].workingSets).toHaveLength(1);
    expect(summary.sessions[4].topWeight).toBe(100);
    // w6 e1RM = 92.5 * 36/32 = 104.1; w2 e1RM = 100 * 36/32 = 112.5
    expect(summary.bestE1rm).toBe(112.5);
    expect(summary.e1rmDelta).toBe(-8.4);

    const single = getExerciseRecentHistory([workouts[1]], "Bench Press", "kg");
    expect(single.sessions).toHaveLength(1);
    expect(single.e1rmDelta).toBeNull();
  });
});

describe("PR detection and workout save summary", () => {
  const prior: Workout[] = [
    {
      id: "prev-1",
      date: "2026-12-27",
      name: "Push Day",
      notes: "",
      unit: "kg",
      updatedAt: "2026-12-27T12:00:00Z",
      exercises: [
        {
          id: "e1",
          name: "Bench Press",
          notes: "",
          sets: [
            { id: "w1", weight: 40, reps: 10, isWarmup: true, completed: true },
            { id: "s1", weight: 80, reps: 5, completed: true }, // e1RM = 90
          ],
        },
      ],
    },
    {
      id: "prev-lb",
      date: "2026-12-20",
      name: "Lower Day",
      notes: "",
      unit: "lb",
      updatedAt: "2026-12-20T12:00:00Z",
      exercises: [
        {
          id: "e2",
          name: "Squat",
          notes: "",
          sets: [{ id: "s2", weight: 220.5, reps: 5, completed: true }], // ~100 kg
        },
      ],
    },
  ];

  test("detects weight and e1RM PRs only on completed working sets with mixed-unit conversion", () => {
    const map = buildExercisePrBaselineMap(prior, "kg");
    expect(map.get("bench press")).toEqual({ bestWeight: 80, bestE1rm: 90 });
    expect(map.get("squat")?.bestWeight).toBe(100);

    expect(detectSetPr({ id: "a", weight: 90, reps: 5, completed: false }, map.get("bench press"))).toBeNull();
    expect(detectSetPr({ id: "b", weight: 90, reps: 5, isWarmup: true, completed: true }, map.get("bench press"))).toBeNull();
    expect(detectSetPr({ id: "c", weight: 85, reps: 5, completed: true }, undefined)).toBeNull();
    expect(detectSetPr({ id: "d", weight: 82.5, reps: 5, completed: true }, map.get("bench press"))).toBe("weight");
    expect(detectSetPr({ id: "e", weight: 80, reps: 6, completed: true }, map.get("bench press"))).toBe("e1rm");
    expect(detectSetPr({ id: "f", weight: 80, reps: 5, completed: true }, map.get("bench press"))).toBeNull();
  });

  test("builds workout save summary with tonnage delta, deduped PR per exercise, and streak", () => {
    const saved: Workout = {
      id: "today",
      date: "2026-12-28",
      name: "Push Day",
      notes: "",
      unit: "kg",
      updatedAt: "2026-12-28T12:00:00Z",
      exercises: [
        {
          id: "e1",
          name: "Bench Press",
          notes: "",
          sets: [
            { id: "s1", weight: 80, reps: 6, completed: true }, // e1RM PR
            { id: "s2", weight: 85, reps: 5, completed: true }, // Weight PR (wins over e1RM PR)
          ],
        },
      ],
    };

    const summary = buildWorkoutSaveSummary(saved, prior, "kg");
    expect(summary.totalVolume).toBe(905); // 480 + 425
    expect(summary.previousVolume).toBe(400);
    expect(summary.volumeDelta).toBe(505);
    expect(summary.volumeDeltaPct).toBe(126);
    expect(summary.completedWorkingSets).toBe(2);
    expect(summary.prsHit).toHaveLength(1);
    expect(summary.prsHit[0]).toMatchObject({
      exerciseName: "Bench Press",
      kind: "weight",
      value: 85,
      previousBest: 80,
      setLabel: "85 × 5",
    });
  });
});
