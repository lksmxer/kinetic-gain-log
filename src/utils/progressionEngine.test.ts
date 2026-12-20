import { describe, expect, test } from "bun:test";
import {
  applyTargetsToWorkout,
  calculateAllNextTargets,
  calculateNextWeightRecommendation,
  roundToIncrement,
} from "./progressionEngine";
import type { ExerciseTarget, Workout } from "@/models/workout";

function makeWorkout(
  id: string,
  date: string,
  exerciseName: string,
  sets: { weight: number; reps: number; rir?: number; rpe?: number; completed?: boolean }[]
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
          completed: s.completed ?? true,
        })),
      },
    ],
  };
}

describe("progressionEngine", () => {
  test("roundToIncrement rounds cleanly without floating point drift", () => {
    expect(roundToIncrement(83.1, 2.5)).toBe(82.5);
    expect(roundToIncrement(84.2, 2.5)).toBe(85);
    expect(roundToIncrement(132, 5)).toBe(130);
    expect(roundToIncrement(61.1, 1.25)).toBe(61.25);
  });

  test("returns start state when no history or override exists", () => {
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Back Squat",
      workouts: [],
      unit: "kg",
    });
    expect(rec.action).toBe("start");
    expect(rec.recommendedWeight).toBeNull();
    expect(rec.sessionCount).toBe(0);
  });

  test("increases weight when all working sets hit repRangeMax", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Barbell Row", [
        { weight: 80, reps: 8, rir: 1.5 },
        { weight: 80, reps: 8, rir: 1 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Barbell Row",
      workouts,
      unit: "kg",
    });
    expect(rec.action).toBe("increase");
    expect(rec.recommendedWeight).toBe(82.5);
    expect(rec.deltaWeight).toBe(2.5);
    expect(rec.suggestedReps).toBe(5);
  });

  test("uses double increment when avgRir beats target by 2 or more", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Bench Press", [
        { weight: 80, reps: 6, rir: 4 },
        { weight: 80, reps: 6, rir: 4 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      settings: { defaultTargetRir: 2, progressionIncrement: 2.5 },
    });
    expect(rec.action).toBe("increase");
    expect(rec.recommendedWeight).toBe(85);
    expect(rec.deltaWeight).toBe(5);
  });

  test("holds weight and adds a rep when mid-range at target RIR", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Bench Press", [
        { weight: 87.5, reps: 5, rir: 1.5 },
        { weight: 87.5, reps: 5, rir: 1 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
    });
    expect(rec.action).toBe("hold");
    expect(rec.recommendedWeight).toBe(87.5);
    expect(rec.deltaWeight).toBe(0);
    expect(rec.suggestedReps).toBe(6);
  });

  test("deloads when reps fall below repRangeMin", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Overhead Press", [
        { weight: 60, reps: 3, rir: 0 },
        { weight: 60, reps: 3, rir: 0 },
      ]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Overhead Press",
      workouts,
      unit: "kg",
    });
    expect(rec.action).toBe("deload");
    expect(rec.recommendedWeight).toBe(57.5);
    expect(rec.deltaWeight).toBe(-2.5);
  });

  test("deloads after two stalled sessions near failure", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-10", "Back Squat", [{ weight: 100, reps: 5, rir: 0.5 }]),
      makeWorkout("w2", "2026-12-14", "Back Squat", [{ weight: 100, reps: 5, rir: 0 }]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Back Squat",
      workouts,
      unit: "kg",
    });
    expect(rec.action).toBe("deload");
    expect(rec.recommendedWeight).toBe(95);
  });

  test("respects pinned manualTargetWeight override", () => {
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
      updatedAt: "2026-12-19T12:00:00.000Z",
    };
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      target,
    });
    expect(rec.action).toBe("custom");
    expect(rec.recommendedWeight).toBe(92.5);
    expect(rec.deltaWeight).toBe(12.5);
    expect(rec.hasCustomRule).toBe(true);
  });

  test("excludes active draft workout id and previews live exercise", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-15", "Bench Press", [{ weight: 80, reps: 5, rir: 2 }]),
      makeWorkout("draft", "2026-12-20", "Bench Press", [{ weight: 80, reps: 8, rir: 2 }]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      excludeWorkoutId: "draft",
    });
    expect(rec.action).toBe("hold");
    expect(rec.lastWeight).toBe(80);
    expect(rec.suggestedReps).toBe(6);

    const preview = calculateNextWeightRecommendation({
      exerciseName: "Bench Press",
      workouts,
      unit: "kg",
      excludeWorkoutId: "draft",
      previewExercise: workouts[1].exercises[0],
    });
    expect(preview.action).toBe("increase");
    expect(preview.recommendedWeight).toBe(82.5);
  });

  test("uses 5 lb default increment for lb unit", () => {
    const workouts = [
      makeWorkout("w1", "2026-12-18", "Deadlift", [{ weight: 225, reps: 8, rir: 2 }]),
    ];
    const rec = calculateNextWeightRecommendation({
      exerciseName: "Deadlift",
      workouts,
      unit: "lb",
    });
    expect(rec.increment).toBe(5);
    expect(rec.recommendedWeight).toBe(230);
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
    const all = calculateAllNextTargets(workouts, targets, "kg");
    expect(all).toHaveLength(2);
    expect(all[0].exerciseName).toBe("Bench Press");
    expect(all[0].recommendedWeight).toBe(82.5);
    expect(all[1].exerciseName).toBe("Overhead Press");
    expect(all[1].recommendedWeight).toBe(55);
  });

  test("applyTargetsToWorkout updates uncompleted sets and leaves completed sets intact", () => {
    const history = [
      makeWorkout("h1", "2026-12-18", "Barbell Row", [{ weight: 80, reps: 8, rir: 1.5 }]),
    ];
    const draft = makeWorkout("d1", "2026-12-20", "Barbell Row", [
      { weight: 80, reps: 5, rir: 2, completed: true },
      { weight: 80, reps: 5, rir: 2, completed: false },
    ]);
    const res = applyTargetsToWorkout(draft, history, [], "kg");
    expect(res.updatedCount).toBe(1);
    expect(res.workout.exercises[0].sets[0].weight).toBe(80);
    expect(res.workout.exercises[0].sets[1].weight).toBe(82.5);
    expect(res.workout.exercises[0].sets[1].reps).toBe(5);
  });
});
