import { describe, expect, test } from "bun:test";
import {
  applyTargetsToWorkout,
  calculateAllNextTargets,
  calculateNextWeightRecommendation,
  detectLiftCategory,
  getSmartLiftPreset,
  roundToIncrement,
} from "./progressionEngine";
import type { ExerciseTarget, Workout } from "@/models/workout";

const REF_DATE = "2026-12-20";

function makeWorkout(
  id: string,
  date: string,
  exerciseName: string,
  sets: {
    weight: number;
    reps: number;
    rir?: number;
    rpe?: number;
    isWarmup?: boolean;
    completed?: boolean;
  }[]
): Workout {
  return {
    id,
    date,
    name: `Session ${id}`,
    updatedAt: `${date}T12:00:00.000Z`,
    unit: "kg",
    exercises: [
      {
        id: `ex-${id}`,
        name: exerciseName,
        sets: sets.map((s, idx) => ({
          id: `s-${id}-${idx}`,
          weight: s.weight,
          reps: s.reps,
          rir: s.rir,
          rpe: s.rpe,
          isWarmup: s.isWarmup,
          completed: s.completed ?? true,
        })),
      },
    ],
  };
}

describe("progressionEngine v3", () => {
  test("roundToIncrement rounds cleanly without floating point drift", () => {
    expect(roundToIncrement(83.1, 2.5)).toBe(82.5);
    expect(roundToIncrement(84.2, 2.5)).toBe(85);
    expect(roundToIncrement(132, 5)).toBe(130);
    expect(roundToIncrement(61.1, 1.25)).toBe(61.25);
  });

  test("detects lift categories and assigns smart presets", () => {
    expect(detectLiftCategory("Back Squat")).toBe("lower_compound");
    expect(detectLiftCategory("Romanian Deadlift")).toBe("lower_compound");
    expect(detectLiftCategory("Bench Press")).toBe("upper_compound");
    expect(detectLiftCategory("Dumbbell Lateral Raise")).toBe("isolation");

    expect(getSmartLiftPreset("Back Squat", "kg", 100)).toEqual({
      increment: 5,
      repRangeMin: 5,
      repRangeMax: 8,
      targetRir: 2,
    });
    expect(getSmartLiftPreset("Incline Dumbbell Press", "kg", 30)).toEqual({
      increment: 2.5,
      repRangeMin: 6,
      repRangeMax: 10,
      targetRir: 2,
    });
    expect(getSmartLiftPreset("Dumbbell Lateral Raise", "kg", 12)).toEqual({
      increment: 1,
      repRangeMin: 8,
      repRangeMax: 12,
      targetRir: 2,
    });
  });

  test("returns start state when no history or override exists", () => {
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Back Squat",
      workouts: [],
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(rec.action).toBe("start");
    expect(rec.recommendedWeight).toBeNull();
    expect(rec.sessionCount).toBe(0);
    expect(rec.liftCategory).toBe("lower_compound");
  });

  test("isolates working sets by excluding explicit warm-ups and untagged light feeders", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Bench Press", [
        { weight: 40, reps: 10, isWarmup: true },
        { weight: 55, reps: 5, rir: 5 }, // untagged feeder < 72% of 100 kg
        { weight: 100, reps: 8, rir: 1 },
        { weight: 100, reps: 8, rir: 1 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      referenceDate: REF_DATE,
      target: {
        exerciseName: "Bench Press",
        increment: 2.5,
        repRangeMin: 5,
        repRangeMax: 8,
        targetRir: 2,
        progressionModel: "double",
        updatedAt: "2026-12-19T10:00:00.000Z",
      },
    });
    expect(rec.workingSetCount).toBe(2);
    expect(rec.excludedWarmupCount).toBe(2);
    expect(rec.action).toBe("increase");
    expect(rec.recommendedWeight).toBe(102.5);
  });

  test("auto-selects Linear for early compound lifts with comfortable RIR", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Barbell Row", [
        { weight: 80, reps: 6, rir: 2.5 },
        { weight: 80, reps: 6, rir: 2.5 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Barbell Row",
      workouts,
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(rec.requestedModel).toBe("auto");
    expect(rec.selectedModel).toBe("linear");
    expect(rec.action).toBe("increase");
    expect(rec.recommendedWeight).toBe(82.5);
  });

  test("auto-selects Top-Set RIR when session mixes a top set with back-off sets", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Back Squat", [
        { weight: 140, reps: 6, rir: 3 },
        { weight: 120, reps: 8, rir: 2 },
        { weight: 120, reps: 8, rir: 2 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Back Squat",
      workouts,
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(rec.selectedModel).toBe("top_set_rir");
    expect(rec.workingSetCount).toBe(3);
    expect(rec.action).toBe("increase");
    expect(rec.recommendedWeight).toBeGreaterThan(140);
  });

  test("auto-selects Double Progression for isolation lifts", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Barbell Curl", [
        { weight: 30, reps: 10, rir: 2 },
        { weight: 30, reps: 10, rir: 2 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Barbell Curl",
      workouts,
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(rec.selectedModel).toBe("double");
    expect(rec.liftCategory).toBe("isolation");
    expect(rec.action).toBe("hold");
    expect(rec.suggestedReps).toBe(11);
  });

  test("holds on a single off-target session and deloads after two consecutive off-target sessions", () => {
    const oneBadDay = [
      makeWorkout("w1", "2026-12-18", "Overhead Press", [
        { weight: 60, reps: 3, rir: 0 },
        { weight: 60, reps: 3, rir: 0 },
      ]),
    ];
    const holdRec = calculateNextWeightRecommendation({
      exerciseName: "Overhead Press",
      workouts: oneBadDay,
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(holdRec.action).toBe("hold");
    expect(holdRec.recommendedWeight).toBe(60);

    const twoBadDays = [
      makeWorkout("w1", "2026-12-14", "Overhead Press", [
        { weight: 60, reps: 4, rir: 0 },
      ]),
      makeWorkout("w2", "2026-12-18", "Overhead Press", [
        { weight: 60, reps: 3, rir: 0 },
      ]),
    ];
    const deloadRec = calculateNextWeightRecommendation({
      exerciseName: "Overhead Press",
      workouts: twoBadDays,
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(deloadRec.action).toBe("deload");
    expect(deloadRec.recommendedWeight).toBe(57.5);
  });

  test("deloads after two stalled sessions near failure", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-12", "Back Squat", [{ weight: 100, reps: 5, rir: 0.5 }]),
      makeWorkout("w2", "2026-12-18", "Back Squat", [{ weight: 100, reps: 5, rir: 0 }]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Back Squat",
      workouts,
      unit: "kg",
      referenceDate: REF_DATE,
    });
    expect(rec.action).toBe("deload");
    expect(rec.recommendedWeight).toBe(95);
  });

  test("applies gentle detraining adjustment after 14+ and 28+ days", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-01", "Bench Press", [{ weight: 100, reps: 8, rir: 2 }]),
    ];
    const nineteenDays = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      referenceDate: "2026-12-20",
    });
    expect(nineteenDays.detrainingDays).toBe(19);
    expect(nineteenDays.action).toBe("hold");
    expect(nineteenDays.recommendedWeight).toBe(100);

    const thirtyDays = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      referenceDate: "2026-12-31",
    });
    expect(thirtyDays.detrainingDays).toBe(30);
    expect(thirtyDays.action).toBe("deload");
    expect(thirtyDays.recommendedWeight).toBe(90);
  });

  test("respects pinned manualTargetWeight and explicit model override", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Bench Press", [{ weight: 80, reps: 5, rir: 2 }]),
    ];
    const target: ExerciseTarget = {
      exerciseName: "Bench Press",
      increment: 2.5,
      repRangeMin: 5,
      repRangeMax: 8,
      targetRir: 2,
      manualTargetWeight: 92.5,
      progressionModel: "double",
      updatedAt: "2026-12-19T12:00:00.000Z",
    };
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      target,
      referenceDate: REF_DATE,
    });
    expect(rec.action).toBe("custom");
    expect(rec.recommendedWeight).toBe(92.5);
    expect(rec.selectedModel).toBe("double");
    expect(rec.requestedModel).toBe("double");
  });

  test("excludes active draft workout id and previews live exercise", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-15", "Bench Press", [{ weight: 80, reps: 5, rir: 1 }]),
      makeWorkout("draft", "2026-12-20", "Bench Press", [{ weight: 80, reps: 8, rir: 1 }]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      excludeWorkoutId: "draft",
      referenceDate: REF_DATE,
      target: {
        exerciseName: "Bench Press",
        increment: 2.5,
        repRangeMin: 5,
        repRangeMax: 8,
        targetRir: 2,
        progressionModel: "double",
        updatedAt: "2026-12-16T10:00:00.000Z",
      },
    });
    expect(rec.action).toBe("hold");
    expect(rec.lastWeight).toBe(80);

    const preview = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      excludeWorkoutId: "draft",
      previewExercise: workouts[1].exercises[0],
      referenceDate: REF_DATE,
      target: {
        exerciseName: "Bench Press",
        increment: 2.5,
        repRangeMin: 5,
        repRangeMax: 8,
        targetRir: 2,
        progressionModel: "double",
        updatedAt: "2026-12-16T10:00:00.000Z",
      },
    });
    expect(preview.action).toBe("increase");
    expect(preview.recommendedWeight).toBe(82.5);
  });

  test("respects disabled smart presets and lb increments", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Deadlift", [{ weight: 225, reps: 8, rir: 2 }]),
    ];
    const smart = calculateNextWeightRecommendation({
      exerciseName: "Deadlift",
      workouts,
      unit: "lb",
      referenceDate: REF_DATE,
    });
    expect(smart.increment).toBe(10);

    const fixed = calculateNextWeightRecommendation({
      exerciseName: "Deadlift",
      workouts,
      unit: "lb",
      settings: { useSmartLiftPresets: false },
      referenceDate: REF_DATE,
    });
    expect(fixed.increment).toBe(5);
  });

  test("calculateAllNextTargets includes lifts from workouts and custom targets", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Bench Press", [{ weight: 80, reps: 8, rir: 2 }]),
    ];
    const targets: ExerciseTarget[] = [
      {
        exerciseName: "Overhead Press",
        increment: 2.5,
        repRangeMin: 5,
        repRangeMax: 8,
        targetRir: 2,
        manualTargetWeight: 55,
        updatedAt: "2026-12-19T12:00:00.000Z",
      },
    ];
    const all = calculateAllNextTargets(workouts, targets, "kg", undefined, REF_DATE);
    expect(all).toHaveLength(2);
    expect(all[0].exerciseName).toBe("Bench Press");
    expect(all[0].recommendedWeight).toBe(82.5);
    expect(all[1].exerciseName).toBe("Overhead Press");
    expect(all[1].recommendedWeight).toBe(55);
  });

  test("applyTargetsToWorkout updates working sets and leaves completed and warm-up sets intact", () => {
    const history = [
      makeWorkout("h1", "2026-12-18", "Barbell Row", [{ weight: 80, reps: 8, rir: 1.5 }]),
    ];
    const draft = makeWorkout("d1", "2026-12-20", "Barbell Row", [
      { weight: 40, reps: 10, isWarmup: true, completed: false },
      { weight: 80, reps: 5, rir: 2, completed: true },
      { weight: 80, reps: 5, rir: 2, completed: false },
    ]);
    const res = applyTargetsToWorkout(draft, history, [], "kg", undefined, undefined, REF_DATE);
    expect(res.updatedCount).toBe(1);
    expect(res.workout.exercises[0].sets[0].weight).toBe(40);
    expect(res.workout.exercises[0].sets[1].weight).toBe(80);
    expect(res.workout.exercises[0].sets[2].weight).toBe(82.5);
    expect(res.workout.exercises[0].sets[2].reps).toBe(5);
  });

  test("converts workout weights when history unit differs from target unit", () => {
    const kgHistory = [
      makeWorkout("u1", "2026-12-18", "Bench Press", [{ weight: 100, reps: 5, rir: 1 }]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts: kgHistory,
      unit: "lb",
      referenceDate: REF_DATE,
    });
    expect(rec.lastWeight).toBe(220.5);
    expect(rec.recommendedWeight).toBeGreaterThanOrEqual(220);
  });
});
