import type { Workout } from "@/models/workout";
import { formatIsoDate, subtractDays } from "@/lib/utils";

export function buildDemoWorkouts(referenceDate: Date = new Date()): Workout[] {
  const day = (daysAgo: number) => formatIsoDate(subtractDays(referenceDate, daysAgo));
  const stamp = (daysAgo: number) => subtractDays(referenceDate, daysAgo).toISOString();

  return [
    {
      id: "demo-push-a",
      date: day(0),
      updatedAt: stamp(0),
      unit: "kg",
      name: "Push A: Strength",
      notes: "Paused first rep on top bench set. Bar speed stayed crisp.",
      exercises: [
        {
          id: "demo-e1",
          name: "Bench Press",
          notes: "2-count pause on chest",
          sets: [
            { id: "demo-s1", weight: 85, reps: 5, rir: 2, rpe: 8, completed: true },
            { id: "demo-s2", weight: 85, reps: 5, rir: 1.5, rpe: 8.5, completed: true },
            { id: "demo-s3", weight: 87.5, reps: 5, rir: 1, rpe: 9, completed: true },
          ],
        },
        {
          id: "demo-e2",
          name: "Overhead Press",
          sets: [
            { id: "demo-s4", weight: 52.5, reps: 6, rir: 2, rpe: 8, completed: true },
            { id: "demo-s5", weight: 52.5, reps: 6, rir: 1.5, rpe: 8.5, completed: true },
            { id: "demo-s6", weight: 50, reps: 7, rir: 1, rpe: 9, completed: true },
          ],
        },
        {
          id: "demo-e3",
          name: "Incline Dumbbell Press",
          sets: [
            { id: "demo-s7", weight: 32.5, reps: 10, rir: 2, rpe: 8, completed: true },
            { id: "demo-s8", weight: 32.5, reps: 9, rir: 1, rpe: 9, completed: true },
          ],
        },
      ],
    },
    {
      id: "demo-pull-a",
      date: day(1),
      updatedAt: stamp(1),
      unit: "kg",
      name: "Pull A: Back & Hinge",
      notes: "Straps on final row set only.",
      exercises: [
        {
          id: "demo-e4",
          name: "Weighted Pull-Up",
          sets: [
            { id: "demo-s9", weight: 20, reps: 6, rir: 2, rpe: 8, completed: true },
            { id: "demo-s10", weight: 20, reps: 6, rir: 1.5, rpe: 8.5, completed: true },
            { id: "demo-s11", weight: 22.5, reps: 5, rir: 1, rpe: 9, completed: true },
          ],
        },
        {
          id: "demo-e5",
          name: "Barbell Row",
          sets: [
            { id: "demo-s12", weight: 82.5, reps: 8, rir: 2, rpe: 8, completed: true },
            { id: "demo-s13", weight: 82.5, reps: 8, rir: 1.5, rpe: 8.5, completed: true },
            { id: "demo-s14", weight: 82.5, reps: 8, rir: 1, rpe: 9, completed: true },
          ],
        },
      ],
    },
    {
      id: "demo-legs-a",
      date: day(2),
      updatedAt: stamp(2),
      unit: "kg",
      name: "Legs A: Squat Focus",
      notes: "Sleeves on top sets. Felt solid out of the hole.",
      exercises: [
        {
          id: "demo-e6",
          name: "Back Squat",
          sets: [
            { id: "demo-s15", weight: 120, reps: 5, rir: 2.5, rpe: 7.5, completed: true },
            { id: "demo-s16", weight: 125, reps: 5, rir: 1.5, rpe: 8.5, completed: true },
            { id: "demo-s17", weight: 127.5, reps: 5, rir: 1, rpe: 9, completed: true },
          ],
        },
        {
          id: "demo-e7",
          name: "Romanian Deadlift",
          sets: [
            { id: "demo-s18", weight: 105, reps: 8, rir: 2, rpe: 8, completed: true },
            { id: "demo-s19", weight: 107.5, reps: 8, rir: 1.5, rpe: 8.5, completed: true },
          ],
        },
      ],
    },
    {
      id: "demo-push-b",
      date: day(4),
      updatedAt: stamp(4),
      unit: "kg",
      name: "Push B: Volume",
      exercises: [
        {
          id: "demo-e8",
          name: "Bench Press",
          sets: [
            { id: "demo-s20", weight: 82.5, reps: 5, rir: 2.5, rpe: 7.5, completed: true },
            { id: "demo-s21", weight: 82.5, reps: 5, rir: 2, rpe: 8, completed: true },
            { id: "demo-s22", weight: 82.5, reps: 6, rir: 1.5, rpe: 8.5, completed: true },
          ],
        },
        {
          id: "demo-e9",
          name: "Overhead Press",
          sets: [
            { id: "demo-s23", weight: 50, reps: 6, rir: 2, rpe: 8, completed: true },
            { id: "demo-s24", weight: 50, reps: 6, rir: 2, rpe: 8, completed: true },
          ],
        },
      ],
    },
    {
      id: "demo-pull-b",
      date: day(6),
      updatedAt: stamp(6),
      unit: "kg",
      name: "Pull B: Density",
      exercises: [
        {
          id: "demo-e10",
          name: "Barbell Row",
          sets: [
            { id: "demo-s25", weight: 77.5, reps: 8, rir: 2, rpe: 8, completed: true },
            { id: "demo-s26", weight: 80, reps: 8, rir: 1.5, rpe: 8.5, completed: true },
          ],
        },
        {
          id: "demo-e11",
          name: "Weighted Pull-Up",
          sets: [
            { id: "demo-s27", weight: 17.5, reps: 6, rir: 2, rpe: 8, completed: true },
            { id: "demo-s28", weight: 17.5, reps: 6, rir: 2, rpe: 8, completed: true },
          ],
        },
      ],
    },
    {
      id: "demo-legs-b",
      date: day(8),
      updatedAt: stamp(8),
      unit: "kg",
      name: "Legs B: Base Builder",
      exercises: [
        {
          id: "demo-e12",
          name: "Back Squat",
          sets: [
            { id: "demo-s29", weight: 115, reps: 5, rir: 2.5, rpe: 7.5, completed: true },
            { id: "demo-s30", weight: 117.5, reps: 5, rir: 2, rpe: 8, completed: true },
            { id: "demo-s31", weight: 120, reps: 5, rir: 1.5, rpe: 8.5, completed: true },
          ],
        },
        {
          id: "demo-e13",
          name: "Romanian Deadlift",
          sets: [
            { id: "demo-s32", weight: 97.5, reps: 8, rir: 2.5, rpe: 7.5, completed: true },
            { id: "demo-s33", weight: 100, reps: 8, rir: 2, rpe: 8, completed: true },
          ],
        },
        {
          id: "demo-e14",
          name: "Bench Press",
          sets: [
            { id: "demo-s34", weight: 80, reps: 5, rir: 2.5, rpe: 7.5, completed: true },
            { id: "demo-s35", weight: 80, reps: 5, rir: 2, rpe: 8, completed: true },
          ],
        },
      ],
    },
  ];
}
