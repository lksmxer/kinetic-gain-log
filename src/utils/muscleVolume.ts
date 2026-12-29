import { formatIsoDate, subtractDays } from "@/lib/utils";
import { EXERCISE_LIBRARY } from "@/data/exercises";
import {
  EXERCISE_CATEGORY_LABELS,
  type ExerciseCategory,
  type ExerciseLibraryEntry,
} from "@/data/exerciseCategories";
import type { Workout } from "@/models/workout";

export type MuscleVolumeCategory = Exclude<ExerciseCategory, "custom"> | "other";

export interface MuscleVolumeRow {
  category: MuscleVolumeCategory;
  label: string;
  workingSets: number;
  totalReps: number;
  exercises: string[];
}

export interface WeeklyMuscleVolumeSummary {
  rows: MuscleVolumeRow[];
  totalWorkingSets: number;
  activeWorkoutsCount: number;
  days: number;
}

const BUILTIN_CATEGORY_MAP = new Map<string, Exclude<ExerciseCategory, "custom">>();
for (const entry of EXERCISE_LIBRARY) {
  if (entry.category !== "custom") {
    BUILTIN_CATEGORY_MAP.set(entry.name.trim().toLowerCase(), entry.category);
  }
}

export function calculateWeeklyMuscleVolume(
  workouts: Workout[],
  customExercises: ExerciseLibraryEntry[] = [],
  days: number = 7,
  referenceDate: Date = new Date()
): WeeklyMuscleVolumeSummary {
  const safeDays = Math.max(1, Math.floor(days));
  const cutoff = formatIsoDate(subtractDays(referenceDate, safeDays - 1));
  const today = formatIsoDate(referenceDate);

  const categoryMap = new Map<string, MuscleVolumeCategory>(BUILTIN_CATEGORY_MAP);
  for (const entry of customExercises) {
    const key = entry.name.trim().toLowerCase();
    if (!key) continue;
    categoryMap.set(key, entry.category === "custom" ? "other" : entry.category);
  }

  const buckets = new Map<
    MuscleVolumeCategory,
    { workingSets: number; totalReps: number; exercises: Set<string> }
  >();
  let totalWorkingSets = 0;
  let activeWorkoutsCount = 0;

  for (const workout of workouts) {
    if (workout.date < cutoff || workout.date > today) continue;
    let countedWorkout = false;

    for (const exercise of workout.exercises) {
      const trimmed = exercise.name.trim();
      if (!trimmed) continue;
      const category = categoryMap.get(trimmed.toLowerCase()) ?? "other";
      let setsInExercise = 0;
      let repsInExercise = 0;

      for (const set of exercise.sets ?? []) {
        if (set.isWarmup) continue;
        if (set.reps > 0 || (set.weight ?? 0) > 0) {
          setsInExercise += 1;
          repsInExercise += Math.max(0, set.reps);
        }
      }

      if (setsInExercise === 0) continue;
      countedWorkout = true;
      totalWorkingSets += setsInExercise;

      const existing = buckets.get(category) ?? {
        workingSets: 0,
        totalReps: 0,
        exercises: new Set<string>(),
      };
      existing.workingSets += setsInExercise;
      existing.totalReps += repsInExercise;
      existing.exercises.add(trimmed);
      buckets.set(category, existing);
    }

    if (countedWorkout) activeWorkoutsCount += 1;
  }

  const rows: MuscleVolumeRow[] = Array.from(buckets.entries())
    .map(([category, data]) => ({
      category,
      label: category === "other" ? "Other" : EXERCISE_CATEGORY_LABELS[category],
      workingSets: data.workingSets,
      totalReps: data.totalReps,
      exercises: Array.from(data.exercises).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => b.workingSets - a.workingSets || a.label.localeCompare(b.label));

  return { rows, totalWorkingSets, activeWorkoutsCount, days: safeDays };
}
