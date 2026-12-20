// Deterministic double-progression + RIR autoregulation engine for next-workout weight targets.
// Pure functions so recommendations work identically across localStorage, JSON exports, Drive sync, and APK.

import type {
  AppSettings,
  Exercise,
  ExerciseTarget,
  Set as WorkoutSet,
  WeightUnit,
  Workout,
} from "@/models/workout";

export type ProgressionAction = "increase" | "hold" | "deload" | "custom" | "start";

export interface NextWeightRecommendation {
  exerciseName: string;
  action: ProgressionAction;
  recommendedWeight: number | null;
  deltaWeight: number;
  targetRepsMin: number;
  targetRepsMax: number;
  suggestedReps: number;
  targetRir: number;
  increment: number;
  lastWeight: number | null;
  lastBestSetLabel: string | null;
  lastSetsSummary: string | null;
  lastAvgRir: number | null;
  lastDate: string | null;
  lastWorkoutName: string | null;
  sessionCount: number;
  reason: string;
  hasCustomRule: boolean;
}

export interface ProgressionRuleDefaults {
  increment: number;
  repRangeMin: number;
  repRangeMax: number;
  targetRir: number;
}

export function normalizeExerciseKey(name: string): string {
  return name.trim().toLowerCase();
}

export function roundToIncrement(weight: number, increment: number): number {
  const step = increment > 0 ? increment : 2.5;
  const rounded = Math.round(weight / step) * step;
  return Math.round(rounded * 100) / 100;
}

export function getDefaultProgressionRule(
  unit: WeightUnit,
  settings?: Partial<AppSettings>
): ProgressionRuleDefaults {
  const defaultStep = unit === "lb" ? 5 : 2.5;
  const increment =
    settings?.progressionIncrement && settings.progressionIncrement > 0
      ? settings.progressionIncrement
      : defaultStep;
  const repRangeMin = Math.max(1, Math.min(50, settings?.defaultRepRangeMin ?? 5));
  const rawMax = settings?.defaultRepRangeMax ?? 8;
  const repRangeMax = Math.max(repRangeMin, Math.min(50, rawMax));
  const targetRir = Math.max(0, Math.min(5, settings?.defaultTargetRir ?? 2));
  return { increment, repRangeMin, repRangeMax, targetRir };
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

function getEffectiveSets(exercise: Exercise): WorkoutSet[] {
  const positive = (exercise.sets ?? []).filter(
    (s) => typeof s.weight === "number" && s.weight > 0 && s.reps > 0
  );
  if (positive.length === 0) return [];
  const completed = positive.filter((s) => s.completed);
  return completed.length > 0 ? completed : positive;
}

function getSetRir(set: WorkoutSet): number | null {
  if (typeof set.rir === "number" && Number.isFinite(set.rir)) {
    return set.rir;
  }
  if (typeof set.rpe === "number" && Number.isFinite(set.rpe)) {
    return Math.max(0, Math.min(5, 10 - set.rpe));
  }
  return null;
}

interface SessionSnapshot {
  date: string;
  updatedAt: string;
  workoutName: string;
  topWeight: number;
  minReps: number;
  maxReps: number;
  avgRir: number | null;
  bestSetLabel: string;
  setsSummary: string;
}

function summarizeExercise(
  exercise: Exercise,
  date: string,
  updatedAt: string,
  workoutName: string
): SessionSnapshot | null {
  const sets = getEffectiveSets(exercise);
  if (sets.length === 0) return null;

  let topWeight = 0;
  for (const s of sets) {
    const w = s.weight ?? 0;
    if (w > topWeight) topWeight = w;
  }

  const topSets = sets.filter((s) => (s.weight ?? 0) === topWeight);
  const minReps = Math.min(...sets.map((s) => s.reps));
  const maxReps = Math.max(...topSets.map((s) => s.reps));

  const rirValues: number[] = [];
  for (const s of sets) {
    const r = getSetRir(s);
    if (r !== null) rirValues.push(r);
  }
  const avgRir =
    rirValues.length > 0
      ? Math.round((rirValues.reduce((sum, v) => sum + v, 0) / rirValues.length) * 10) / 10
      : null;

  const bestTopSet = topSets.reduce((best, curr) => (curr.reps > best.reps ? curr : best), topSets[0]);
  const bestSetLabel = `${formatNumber(bestTopSet.weight ?? 0)} x ${bestTopSet.reps}`;
  const setsSummary = sets
    .slice(0, 6)
    .map((s) => `${formatNumber(s.weight ?? 0)}x${s.reps}`)
    .join(", ");

  return {
    date,
    updatedAt,
    workoutName,
    topWeight: Math.round(topWeight * 100) / 100,
    minReps,
    maxReps,
    avgRir,
    bestSetLabel,
    setsSummary: sets.length > 6 ? `${setsSummary}, +${sets.length - 6}` : setsSummary,
  };
}

export interface RecommendationParams {
  exerciseName: string;
  workouts: Workout[];
  unit: WeightUnit;
  settings?: Partial<AppSettings>;
  target?: ExerciseTarget;
  excludeWorkoutId?: string;
  previewExercise?: Exercise;
}

export function calculateNextWeightRecommendation({
  exerciseName,
  workouts,
  unit,
  settings,
  target,
  excludeWorkoutId,
  previewExercise,
}: RecommendationParams): NextWeightRecommendation {
  const trimmedName = exerciseName.trim();
  const key = normalizeExerciseKey(trimmedName);
  const defaults = getDefaultProgressionRule(unit, settings);
  const increment = target?.increment && target.increment > 0 ? target.increment : defaults.increment;
  const targetRepsMin = target?.repRangeMin ?? defaults.repRangeMin;
  const targetRepsMax = Math.max(targetRepsMin, target?.repRangeMax ?? defaults.repRangeMax);
  const targetRir = target?.targetRir ?? defaults.targetRir;
  const hasCustomRule = Boolean(target);

  const history: SessionSnapshot[] = [];

  if (key) {
    const sortedWorkouts = [...workouts]
      .filter((w) => !excludeWorkoutId || w.id !== excludeWorkoutId)
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
      });

    for (const workout of sortedWorkouts) {
      const matching = workout.exercises.filter((ex) => normalizeExerciseKey(ex.name) === key);
      if (matching.length === 0) continue;
      // Combine multiple entries of the same lift within a single session.
      const combined: Exercise = {
        id: matching[0].id,
        name: trimmedName,
        sets: matching.flatMap((ex) => ex.sets ?? []),
      };
      const snap = summarizeExercise(combined, workout.date, workout.updatedAt ?? "", workout.name);
      if (snap) history.push(snap);
    }
  }

  if (previewExercise) {
    const previewSnap = summarizeExercise(
      previewExercise,
      "Today",
      new Date().toISOString(),
      "Active session"
    );
    if (previewSnap) {
      history.unshift(previewSnap);
    }
  }

  const latest = history[0] ?? null;
  const previous = history[1] ?? null;
  const sessionCount = history.length;

  if (target?.manualTargetWeight && target.manualTargetWeight > 0) {
    const manual = Math.round(target.manualTargetWeight * 100) / 100;
    const delta = latest ? Math.round((manual - latest.topWeight) * 100) / 100 : 0;
    return {
      exerciseName: trimmedName || target.exerciseName,
      action: "custom",
      recommendedWeight: manual,
      deltaWeight: delta,
      targetRepsMin,
      targetRepsMax,
      suggestedReps: targetRepsMin,
      targetRir,
      increment,
      lastWeight: latest?.topWeight ?? null,
      lastBestSetLabel: latest?.bestSetLabel ?? null,
      lastSetsSummary: latest?.setsSummary ?? null,
      lastAvgRir: latest?.avgRir ?? null,
      lastDate: latest?.date ?? null,
      lastWorkoutName: latest?.workoutName ?? null,
      sessionCount,
      reason: latest
        ? `Pinned custom target weight (last top set ${formatNumber(latest.topWeight)} ${unit}).`
        : "Pinned custom target weight.",
      hasCustomRule: true,
    };
  }

  if (!latest) {
    return {
      exerciseName: trimmedName,
      action: "start",
      recommendedWeight: null,
      deltaWeight: 0,
      targetRepsMin,
      targetRepsMax,
      suggestedReps: targetRepsMin,
      targetRir,
      increment,
      lastWeight: null,
      lastBestSetLabel: null,
      lastSetsSummary: null,
      lastAvgRir: null,
      lastDate: null,
      lastWorkoutName: null,
      sessionCount: 0,
      reason: "Log one session with weight and reps to calculate a target load.",
      hasCustomRule,
    };
  }

  const stalledLowRir = Boolean(
    previous &&
      latest.topWeight === previous.topWeight &&
      latest.maxReps <= previous.maxReps &&
      latest.avgRir !== null &&
      latest.avgRir <= 0.5
  );

  // 1. Deload if reps fell below range or lift stalled twice near failure.
  if (latest.maxReps < targetRepsMin || stalledLowRir) {
    const rawDrop = Math.max(increment, roundToIncrement(latest.topWeight * 0.05, increment));
    const recommendedWeight = Math.max(
      increment,
      Math.round(roundToIncrement(latest.topWeight - rawDrop, increment) * 100) / 100
    );
    const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;
    const reason = stalledLowRir
      ? `Two sessions at ${formatNumber(latest.topWeight)} ${unit} near failure (avg RIR ${latest.avgRir}). Drop ${formatNumber(Math.abs(deltaWeight))} ${unit} to reset bar speed.`
      : `Top set hit ${latest.maxReps} reps, below your ${targetRepsMin} to ${targetRepsMax} rep range. Drop ${formatNumber(Math.abs(deltaWeight))} ${unit} and rebuild.`;

    return {
      exerciseName: trimmedName,
      action: "deload",
      recommendedWeight,
      deltaWeight,
      targetRepsMin,
      targetRepsMax,
      suggestedReps: targetRepsMin,
      targetRir,
      increment,
      lastWeight: latest.topWeight,
      lastBestSetLabel: latest.bestSetLabel,
      lastSetsSummary: latest.setsSummary,
      lastAvgRir: latest.avgRir,
      lastDate: latest.date,
      lastWorkoutName: latest.workoutName,
      sessionCount,
      reason,
      hasCustomRule,
    };
  }

  // 2. Increase weight if top of rep range reached or strong RIR headroom exists.
  const hitTopReps =
    latest.minReps >= targetRepsMax && (latest.avgRir === null || latest.avgRir >= 0.5);
  const highRirHeadroom =
    latest.minReps >= targetRepsMin && latest.avgRir !== null && latest.avgRir >= targetRir + 1;

  if (hitTopReps || highRirHeadroom) {
    const largeJump =
      latest.avgRir !== null && latest.avgRir >= targetRir + 2 && latest.minReps >= targetRepsMin;
    const maxStep = Math.max(increment, roundToIncrement(latest.topWeight * 0.1, increment));
    const step = largeJump ? Math.min(increment * 2, maxStep) : increment;
    const recommendedWeight = Math.round(roundToIncrement(latest.topWeight + step, increment) * 100) / 100;
    const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;

    let reason: string;
    if (hitTopReps && latest.avgRir !== null) {
      reason = `All sets hit ${targetRepsMax}+ reps at avg RIR ${latest.avgRir}. Add ${formatNumber(deltaWeight)} ${unit} and restart at ${targetRepsMin} reps.`;
    } else if (hitTopReps) {
      reason = `All sets hit ${targetRepsMax}+ reps. Add ${formatNumber(deltaWeight)} ${unit} and restart at ${targetRepsMin} reps.`;
    } else {
      reason = `Avg RIR ${latest.avgRir} beat target RIR ${targetRir}. Add ${formatNumber(deltaWeight)} ${unit} at ${targetRepsMin} reps.`;
    }

    return {
      exerciseName: trimmedName,
      action: "increase",
      recommendedWeight,
      deltaWeight,
      targetRepsMin,
      targetRepsMax,
      suggestedReps: targetRepsMin,
      targetRir,
      increment,
      lastWeight: latest.topWeight,
      lastBestSetLabel: latest.bestSetLabel,
      lastSetsSummary: latest.setsSummary,
      lastAvgRir: latest.avgRir,
      lastDate: latest.date,
      lastWorkoutName: latest.workoutName,
      sessionCount,
      reason,
      hasCustomRule,
    };
  }

  // 3. Hold load and add reps toward targetRepsMax.
  const suggestedReps = Math.min(targetRepsMax, Math.max(targetRepsMin, latest.minReps + 1));
  const rirNote = latest.avgRir !== null ? ` at avg RIR ${latest.avgRir}` : "";
  const reason = `Hold ${formatNumber(latest.topWeight)} ${unit} and aim for ${suggestedReps} reps${rirNote} before adding ${formatNumber(increment)} ${unit}.`;

  return {
    exerciseName: trimmedName,
    action: "hold",
    recommendedWeight: latest.topWeight,
    deltaWeight: 0,
    targetRepsMin,
    targetRepsMax,
    suggestedReps,
    targetRir,
    increment,
    lastWeight: latest.topWeight,
    lastBestSetLabel: latest.bestSetLabel,
    lastSetsSummary: latest.setsSummary,
    lastAvgRir: latest.avgRir,
    lastDate: latest.date,
    lastWorkoutName: latest.workoutName,
    sessionCount,
    reason,
    hasCustomRule,
  };
}

export function buildTargetMap(targets: ExerciseTarget[]): Map<string, ExerciseTarget> {
  const map = new Map<string, ExerciseTarget>();
  for (const t of targets) {
    const key = normalizeExerciseKey(t.exerciseName);
    if (!key) continue;
    const existing = map.get(key);
    if (!existing || Date.parse(t.updatedAt) > Date.parse(existing.updatedAt)) {
      map.set(key, t);
    }
  }
  return map;
}

export function calculateAllNextTargets(
  workouts: Workout[],
  targets: ExerciseTarget[],
  unit: WeightUnit,
  settings?: Partial<AppSettings>
): NextWeightRecommendation[] {
  const namesByKey = new Map<string, string>();
  const targetMap = buildTargetMap(targets);

  const ordered = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  for (const w of ordered) {
    for (const ex of w.exercises) {
      const trimmed = ex.name.trim();
      if (!trimmed) continue;
      namesByKey.set(normalizeExerciseKey(trimmed), trimmed);
    }
  }
  for (const [key, t] of targetMap.entries()) {
    if (!namesByKey.has(key)) {
      namesByKey.set(key, t.exerciseName.trim());
    }
  }

  const recommendations = Array.from(namesByKey.entries()).map(([key, name]) =>
    calculateNextWeightRecommendation({
      exerciseName: name,
      workouts,
      unit,
      settings,
      target: targetMap.get(key),
    })
  );

  return recommendations.sort((a, b) => {
    const dateCmp = (b.lastDate ?? "").localeCompare(a.lastDate ?? "");
    if (dateCmp !== 0) return dateCmp;
    return a.exerciseName.localeCompare(b.exerciseName);
  });
}

export function applyTargetsToWorkout(
  workout: Workout,
  workouts: Workout[],
  targets: ExerciseTarget[],
  unit: WeightUnit,
  settings?: Partial<AppSettings>,
  makeSetId: () => string = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
): { workout: Workout; updatedCount: number } {
  const targetMap = buildTargetMap(targets);
  let updatedCount = 0;

  const nextExercises = workout.exercises.map((exercise) => {
    const trimmed = exercise.name.trim();
    if (!trimmed) return exercise;
    const rec = calculateNextWeightRecommendation({
      exerciseName: trimmed,
      workouts,
      unit,
      settings,
      target: targetMap.get(normalizeExerciseKey(trimmed)),
      excludeWorkoutId: workout.id,
    });
    if (rec.recommendedWeight === null) return exercise;

    const rpe = Math.max(5, Math.min(10, 10 - rec.targetRir));
    updatedCount++;

    if (exercise.sets.length === 0) {
      return {
        ...exercise,
        sets: [
          {
            id: makeSetId(),
            weight: rec.recommendedWeight,
            reps: rec.suggestedReps,
            rir: rec.targetRir,
            rpe,
            completed: false,
          },
        ],
      };
    }

    return {
      ...exercise,
      sets: exercise.sets.map((s) =>
        s.completed
          ? s
          : {
              ...s,
              weight: rec.recommendedWeight ?? s.weight,
              reps: rec.suggestedReps,
              rir: rec.targetRir,
              rpe,
            }
      ),
    };
  });

  return {
    workout: {
      ...workout,
      exercises: nextExercises,
    },
    updatedCount,
  };
}
