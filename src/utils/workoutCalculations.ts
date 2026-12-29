import type { Exercise, Set, WeightUnit, Workout } from "@/models/workout";
import { formatIsoDate, formatWeekdayInitial, subtractDays } from "@/lib/utils";

function normalizeExerciseSetsUnit(
  exercise: Exercise,
  fromUnit: WeightUnit | undefined,
  targetUnit: WeightUnit | undefined
): Exercise {
  if (!targetUnit || !fromUnit || fromUnit === targetUnit) return exercise;
  return {
    ...exercise,
    sets: (exercise.sets ?? []).map((s) =>
      typeof s.weight === "number"
        ? { ...s, weight: convertWeight(s.weight, fromUnit, targetUnit) }
        : s
    ),
  };
}

export const calculateOneRepMax = (
  exercise: Exercise,
  fromUnit?: WeightUnit,
  targetUnit?: WeightUnit
): number | null => {
  const source = normalizeExerciseSetsUnit(exercise, fromUnit, targetUnit);
  if (!source.sets || source.sets.length === 0) return null;

  // Find the working set with the highest weight x reps value
  let bestSet: Set | null = null;
  let bestValue = 0;

  for (const current of source.sets) {
    if (current.isWarmup) continue;
    if (!current.weight || !current.reps) continue;

    const currentValue = current.weight * current.reps;
    if (currentValue > bestValue) {
      bestValue = currentValue;
      bestSet = current;
    }
  }

  if (!bestSet || !bestSet.weight || !bestSet.reps) return null;

  // Brzycki formula: 1RM = weight x (36 / (37 - reps))
  return bestSet.weight * (36 / (37 - Math.min(bestSet.reps, 36)));
};

export interface VolumeData {
  exerciseName: string;
  totalVolume: number;
  setCount: number;
  totalReps: number;
}

export const calculateVolumeByExercise = (
  workout: Workout,
  targetUnit?: WeightUnit
): VolumeData[] => {
  const exercises = workout.exercises;
  const numExercises = exercises.length;
  const result = new Array(numExercises);
  const fromUnit = workout.unit;
  const needsConversion = Boolean(targetUnit && fromUnit && fromUnit !== targetUnit);

  for (let i = 0; i < numExercises; i++) {
    const exercise = exercises[i];
    let totalVolume = 0;
    let totalReps = 0;
    let setCount = 0;

    const sets = exercise.sets;
    if (sets) {
      const numSets = sets.length;
      for (let j = 0; j < numSets; j++) {
        const set = sets[j];
        if (set.isWarmup) continue;
        const rawWeight = set.weight;
        const reps = set.reps;

        if (rawWeight && reps) {
          const weight =
            needsConversion && fromUnit && targetUnit
              ? convertWeight(rawWeight, fromUnit, targetUnit)
              : rawWeight;
          totalVolume += weight * reps;
          totalReps += reps;
          setCount++;
        }
      }
    }

    result[i] = {
      exerciseName: exercise.name || "Unnamed Exercise",
      totalVolume,
      setCount,
      totalReps,
    };
  }

  return result;
};

const WARMUP_PROTOCOL = [
  { percentage: 0.4, reps: 10 },
  { percentage: 0.6, reps: 8 },
  { percentage: 0.8, reps: 5 },
  { percentage: 0.9, reps: 3 },
];

export const generateWarmupSets = (
  workingWeight: number,
  rounding: number = 5
): { weight: number; reps: number }[] => {
  const step = rounding > 0 ? rounding : 5;
  const numSets = WARMUP_PROTOCOL.length;
  const warmupSets = new Array(numSets);
  for (let i = 0; i < numSets; i++) {
    const set = WARMUP_PROTOCOL[i];
    warmupSets[i] = {
      weight: Math.round((workingWeight * set.percentage) / step) * step,
      reps: set.reps,
    };
  }
  return warmupSets;
};

export interface WorkoutSummary {
  exerciseCount: number;
  totalSets: number;
  completedSets: number;
  totalReps: number;
  totalVolume: number;
  topOneRepMax: number | null;
  topOneRepMaxExercise: string | null;
}

export const calculateWorkoutSummary = (workout: Workout): WorkoutSummary => {
  let totalSets = 0;
  let completedSets = 0;
  let totalReps = 0;
  let totalVolume = 0;
  let topOneRepMax: number | null = null;
  let topOneRepMaxExercise: string | null = null;

  for (const exercise of workout.exercises) {
    const sets = exercise.sets ?? [];
    for (const set of sets) {
      if (set.isWarmup) continue;
      totalSets++;
      if (set.completed) completedSets++;
      if (set.reps > 0) totalReps += set.reps;
      if (set.weight && set.reps && set.weight > 0 && set.reps > 0) {
        totalVolume += set.weight * set.reps;
      }
    }
    const e1rm = calculateOneRepMax(exercise);
    if (e1rm !== null && (topOneRepMax === null || e1rm > topOneRepMax)) {
      topOneRepMax = e1rm;
      topOneRepMaxExercise = exercise.name || "Unnamed Exercise";
    }
  }

  return {
    exerciseCount: workout.exercises.length,
    totalSets,
    completedSets,
    totalReps,
    totalVolume: Math.round(totalVolume * 100) / 100,
    topOneRepMax,
    topOneRepMaxExercise,
  };
};

export const getUniqueExerciseNames = (workouts: Workout[]): string[] => {
  const byKey = new Map<string, string>();
  const ordered = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  for (const workout of ordered) {
    for (const exercise of workout.exercises) {
      const trimmed = exercise.name.trim();
      if (!trimmed) continue;
      byKey.set(trimmed.toLowerCase(), trimmed);
    }
  }
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
};

export interface StrengthProgressPoint {
  date: string;
  workoutId: string;
  workoutName: string;
  e1rm: number;
  topWeight: number;
  totalVolume: number;
  bestSetLabel: string;
}

export const calculateStrengthProgress = (
  workouts: Workout[],
  exerciseName: string,
  targetUnit?: WeightUnit
): StrengthProgressPoint[] => {
  const target = exerciseName.trim().toLowerCase();
  if (!target) return [];

  const points: StrengthProgressPoint[] = [];
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));

  for (const workout of sorted) {
    let bestE1rm = 0;
    let topWeight = 0;
    let totalVolume = 0;
    let bestSetLabel = "";

    for (const rawExercise of workout.exercises) {
      if (rawExercise.name.trim().toLowerCase() !== target) continue;

      const exercise = normalizeExerciseSetsUnit(rawExercise, workout.unit, targetUnit);
      const e1rm = calculateOneRepMax(exercise);
      if (e1rm && e1rm > bestE1rm) {
        bestE1rm = e1rm;
      }

      for (const set of exercise.sets ?? []) {
        if (set.isWarmup) continue;
        if (!set.weight || !set.reps || set.weight <= 0 || set.reps <= 0) continue;
        totalVolume += set.weight * set.reps;
        if (set.weight > topWeight) {
          topWeight = set.weight;
        }
        const setScore = set.weight * (36 / (37 - Math.min(set.reps, 36)));
        if (setScore >= bestE1rm || !bestSetLabel) {
          bestSetLabel = `${set.weight} × ${set.reps}`;
        }
      }
    }

    if (bestE1rm > 0) {
      points.push({
        date: workout.date,
        workoutId: workout.id,
        workoutName: workout.name,
        e1rm: Math.round(bestE1rm * 10) / 10,
        topWeight: Math.round(topWeight * 10) / 10,
        totalVolume: Math.round(totalVolume * 10) / 10,
        bestSetLabel,
      });
    }
  }

  return points;
};

export interface PersonalRecords {
  bestE1rm: number;
  bestE1rmExercise: string | null;
  heaviestWeight: number;
  heaviestExercise: string | null;
  totalVolume: number;
  totalSets: number;
  totalWorkouts: number;
}

export const calculatePersonalRecords = (
  workouts: Workout[],
  targetUnit?: WeightUnit
): PersonalRecords => {
  let bestE1rm = 0;
  let bestE1rmExercise: string | null = null;
  let heaviestWeight = 0;
  let heaviestExercise: string | null = null;
  let totalVolume = 0;
  let totalSets = 0;

  for (const workout of workouts) {
    for (const rawExercise of workout.exercises) {
      const label = rawExercise.name.trim() || "Unnamed Exercise";
      const exercise = normalizeExerciseSetsUnit(rawExercise, workout.unit, targetUnit);
      const e1rm = calculateOneRepMax(exercise);
      if (e1rm !== null && e1rm > bestE1rm) {
        bestE1rm = e1rm;
        bestE1rmExercise = label;
      }

      for (const set of exercise.sets ?? []) {
        if (set.isWarmup) continue;
        totalSets++;
        if (set.weight && set.weight > heaviestWeight) {
          heaviestWeight = set.weight;
          heaviestExercise = label;
        }
        if (set.weight && set.reps && set.weight > 0 && set.reps > 0) {
          totalVolume += set.weight * set.reps;
        }
      }
    }
  }

  return {
    bestE1rm: Math.round(bestE1rm * 10) / 10,
    bestE1rmExercise,
    heaviestWeight: Math.round(heaviestWeight * 10) / 10,
    heaviestExercise,
    totalVolume: Math.round(totalVolume),
    totalSets,
    totalWorkouts: workouts.length,
  };
};

export const calculateStreak = (workouts: Workout[], referenceDate: Date = new Date()): number => {
  const days = new Set(workouts.map((w) => w.date));
  let count = 0;
  let cursor = new Date(referenceDate);
  if (!days.has(formatIsoDate(cursor))) {
    cursor = subtractDays(cursor, 1);
  }
  while (days.has(formatIsoDate(cursor))) {
    count++;
    cursor = subtractDays(cursor, 1);
  }
  return count;
};

export interface DayActivity {
  date: string;
  label: string;
  dayNum: string;
  done: boolean;
  count: number;
}

export const getLast7DaysActivity = (
  workouts: Workout[],
  referenceDate: Date = new Date()
): DayActivity[] => {
  const counts = new Map<string, number>();
  for (const w of workouts) {
    counts.set(w.date, (counts.get(w.date) ?? 0) + 1);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const d = subtractDays(referenceDate, 6 - i);
    const iso = formatIsoDate(d);
    const count = counts.get(iso) ?? 0;
    return {
      date: iso,
      label: formatWeekdayInitial(d),
      dayNum: String(d.getDate()),
      done: count > 0,
      count,
    };
  });
};

export const calculateOneRepMaxPercentages = (
  oneRm: number
): { pct: number; weight: number }[] => {
  const levels = [95, 90, 85, 80, 75, 70];
  return levels.map((pct) => ({
    pct,
    weight: Math.round(((oneRm * pct) / 100) * 10) / 10,
  }));
};

export const aggregateVolumeAcrossWorkouts = (
  workouts: Workout[],
  targetUnit?: WeightUnit
): VolumeData[] => {
  const map = new Map<string, VolumeData>();
  for (const workout of workouts) {
    const rows = calculateVolumeByExercise(workout, targetUnit);
    for (const row of rows) {
      const key = row.exerciseName.trim().toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.totalVolume += row.totalVolume;
        existing.setCount += row.setCount;
        existing.totalReps += row.totalReps;
      } else {
        map.set(key, { ...row });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalVolume - a.totalVolume);
};

const escapeCsvField = (value: string | number | boolean | undefined): string => {
  if (value === undefined || value === null) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const workoutsToCsv = (workouts: Workout[], defaultUnit: WeightUnit = "kg"): string => {
  const headers = [
    "date",
    "workout_name",
    "exercise",
    "set_number",
    "weight",
    "unit",
    "reps",
    "rir",
    "rpe",
    "completed",
    "notes",
  ];
  const lines = [headers.join(",")];
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));

  for (const workout of sorted) {
    const unit = workout.unit ?? defaultUnit;
    for (const exercise of workout.exercises) {
      const sets = exercise.sets ?? [];
      if (sets.length === 0) {
        lines.push(
          [
            workout.date,
            workout.name,
            exercise.name,
            0,
            "",
            unit,
            0,
            "",
            "",
            false,
            exercise.notes || workout.notes || "",
          ]
            .map(escapeCsvField)
            .join(",")
        );
        continue;
      }
      sets.forEach((set, idx) => {
        lines.push(
          [
            workout.date,
            workout.name,
            exercise.name,
            idx + 1,
            set.weight ?? "",
            unit,
            set.reps,
            set.rir ?? "",
            set.rpe ?? "",
            set.completed,
            idx === 0 ? exercise.notes || workout.notes || "" : "",
          ]
            .map(escapeCsvField)
            .join(",")
        );
      });
    }
  }

  return lines.join("\n");
};

export interface PlateLoadout {
  barWeight: number;
  platesPerSide: { weight: number; count: number }[];
  remainder: number;
}

export function calculatePlatesPerSide(
  totalWeight: number,
  unit: WeightUnit,
  barWeight: number = unit === "lb" ? 45 : 20
): PlateLoadout {
  const sizes =
    unit === "lb"
      ? [45, 35, 25, 10, 5, 2.5]
      : [25, 20, 15, 10, 5, 2.5, 1.25];
  if (!Number.isFinite(totalWeight) || totalWeight <= barWeight) {
    return { barWeight, platesPerSide: [], remainder: 0 };
  }
  let perSide = (totalWeight - barWeight) / 2;
  const platesPerSide: { weight: number; count: number }[] = [];
  for (const plate of sizes) {
    const count = Math.floor((perSide + 1e-6) / plate);
    if (count > 0) {
      platesPerSide.push({ weight: plate, count });
      perSide = Math.max(0, perSide - count * plate);
    }
  }
  return {
    barWeight,
    platesPerSide,
    remainder: Math.round(perSide * 2 * 100) / 100,
  };
}

export function convertWeight(weight: number, fromUnit: WeightUnit, toUnit: WeightUnit): number {
  if (fromUnit === toUnit) return weight;
  const factor = toUnit === "lb" ? 2.20462 : 1 / 2.20462;
  return Math.round(weight * factor * 4) / 4;
}

export interface ExerciseHistorySession {
  workoutId: string;
  workoutName: string;
  date: string;
  workingSets: Set[];
  bestE1rm: number;
  topWeight: number;
  volume: number;
}

export interface ExerciseHistorySummary {
  sessions: ExerciseHistorySession[];
  bestE1rm: number | null;
  e1rmDelta: number | null;
}

export function getExerciseRecentHistory(
  workouts: Workout[],
  exerciseName: string,
  targetUnit: WeightUnit,
  excludeWorkoutId?: string,
  limit: number = 5
): ExerciseHistorySummary {
  const key = exerciseName.trim().toLowerCase();
  if (!key || limit <= 0) {
    return { sessions: [], bestE1rm: null, e1rmDelta: null };
  }

  const ordered = [...workouts].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });

  const sessions: ExerciseHistorySession[] = [];
  for (const workout of ordered) {
    if (excludeWorkoutId && workout.id === excludeWorkoutId) continue;
    const fromUnit = workout.unit ?? targetUnit;
    const workingSets: Set[] = [];
    let bestE1rm = 0;
    let topWeight = 0;
    let volume = 0;

    for (const rawExercise of workout.exercises) {
      if (rawExercise.name.trim().toLowerCase() !== key) continue;
      const converted = normalizeExerciseSetsUnit(rawExercise, fromUnit, targetUnit);
      const e1rm = calculateOneRepMax(converted);
      if (e1rm && e1rm > bestE1rm) bestE1rm = e1rm;

      for (const set of converted.sets ?? []) {
        if (set.isWarmup) continue;
        workingSets.push(set);
        if (set.weight && set.reps && set.weight > 0 && set.reps > 0) {
          volume += set.weight * set.reps;
          if (set.weight > topWeight) topWeight = set.weight;
        }
      }
    }

    if (workingSets.length > 0) {
      sessions.push({
        workoutId: workout.id,
        workoutName: workout.name || "Untitled session",
        date: workout.date,
        workingSets,
        bestE1rm: Math.round(bestE1rm * 10) / 10,
        topWeight: Math.round(topWeight * 10) / 10,
        volume: Math.round(volume * 10) / 10,
      });
      if (sessions.length >= limit) break;
    }
  }

  const validE1rms = sessions.map((s) => s.bestE1rm).filter((v) => v > 0);
  const bestE1rm = validE1rms.length > 0 ? Math.max(...validE1rms) : null;
  const e1rmDelta =
    validE1rms.length >= 2
      ? Math.round((validE1rms[0] - validE1rms[validE1rms.length - 1]) * 10) / 10
      : null;

  return { sessions, bestE1rm, e1rmDelta };
}

export interface ExercisePrBaseline {
  bestWeight: number;
  bestE1rm: number;
}

export type SetPrKind = "weight" | "e1rm";

export interface WorkoutPrHit {
  exerciseName: string;
  kind: SetPrKind;
  value: number;
  previousBest: number;
  setLabel: string;
}

export interface WorkoutSaveSummary {
  workoutName: string;
  date: string;
  exerciseCount: number;
  completedWorkingSets: number;
  totalVolume: number;
  previousVolume: number | null;
  volumeDelta: number | null;
  volumeDeltaPct: number | null;
  streakDays: number;
  prsHit: WorkoutPrHit[];
}

export function buildExercisePrBaselineMap(
  workouts: Workout[],
  targetUnit: WeightUnit,
  excludeWorkoutId?: string
): Map<string, ExercisePrBaseline> {
  const map = new Map<string, ExercisePrBaseline>();

  for (const workout of workouts) {
    if (excludeWorkoutId && workout.id === excludeWorkoutId) continue;
    const fromUnit = workout.unit ?? targetUnit;

    for (const rawExercise of workout.exercises) {
      const key = rawExercise.name.trim().toLowerCase();
      if (!key) continue;
      const converted = normalizeExerciseSetsUnit(rawExercise, fromUnit, targetUnit);

      let bestWeight = map.get(key)?.bestWeight ?? 0;
      let bestE1rm = map.get(key)?.bestE1rm ?? 0;

      for (const set of converted.sets ?? []) {
        if (set.isWarmup || !set.weight || !set.reps || set.weight <= 0 || set.reps <= 0) {
          continue;
        }
        if (set.weight > bestWeight) bestWeight = set.weight;
        const e1rm = set.weight * (36 / (37 - Math.min(set.reps, 36)));
        if (e1rm > bestE1rm) bestE1rm = e1rm;
      }

      if (bestWeight > 0) {
        map.set(key, {
          bestWeight: Math.round(bestWeight * 100) / 100,
          bestE1rm: Math.round(bestE1rm * 100) / 100,
        });
      }
    }
  }

  return map;
}

export function detectSetPr(
  set: Set,
  baseline: ExercisePrBaseline | undefined
): SetPrKind | null {
  if (
    !baseline ||
    baseline.bestWeight <= 0 ||
    !set.completed ||
    set.isWarmup ||
    !set.weight ||
    set.weight <= 0 ||
    !set.reps ||
    set.reps <= 0
  ) {
    return null;
  }

  if (set.weight > baseline.bestWeight) return "weight";
  const e1rm = set.weight * (36 / (37 - Math.min(set.reps, 36)));
  if (e1rm > baseline.bestE1rm + 0.05) return "e1rm";
  return null;
}

function sumWorkoutWorkingVolume(workout: Workout, targetUnit: WeightUnit): {
  volume: number;
  completedWorkingSets: number;
} {
  const fromUnit = workout.unit ?? targetUnit;
  let volume = 0;
  let completedWorkingSets = 0;

  for (const rawExercise of workout.exercises) {
    const converted = normalizeExerciseSetsUnit(rawExercise, fromUnit, targetUnit);
    for (const set of converted.sets ?? []) {
      if (set.isWarmup) continue;
      if (set.completed) completedWorkingSets += 1;
      if (set.weight && set.reps && set.weight > 0 && set.reps > 0) {
        volume += set.weight * set.reps;
      }
    }
  }

  return { volume: Math.round(volume * 10) / 10, completedWorkingSets };
}

export function buildWorkoutSaveSummary(
  savedWorkout: Workout,
  priorWorkouts: Workout[],
  unit: WeightUnit
): WorkoutSaveSummary {
  const priors = priorWorkouts.filter((w) => w.id !== savedWorkout.id);
  const { volume: totalVolume, completedWorkingSets } = sumWorkoutWorkingVolume(savedWorkout, unit);

  const targetNameKey = savedWorkout.name.trim().toLowerCase();
  const sortedPriors = [...priors].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });
  const matchingPrior =
    (targetNameKey
      ? sortedPriors.find((w) => w.name.trim().toLowerCase() === targetNameKey)
      : undefined) ?? sortedPriors[0];

  const previousVolume = matchingPrior ? sumWorkoutWorkingVolume(matchingPrior, unit).volume : null;
  const volumeDelta =
    previousVolume !== null ? Math.round((totalVolume - previousVolume) * 10) / 10 : null;
  const volumeDeltaPct =
    previousVolume !== null && previousVolume > 0 && volumeDelta !== null
      ? Math.round((volumeDelta / previousVolume) * 100)
      : null;

  const baselines = buildExercisePrBaselineMap(priors, unit, savedWorkout.id);
  const fromUnit = savedWorkout.unit ?? unit;
  const prsByKey = new Map<string, WorkoutPrHit>();

  for (const rawExercise of savedWorkout.exercises) {
    const trimmed = rawExercise.name.trim();
    const key = trimmed.toLowerCase();
    const baseline = baselines.get(key);
    if (!key || !baseline) continue;

    const converted = normalizeExerciseSetsUnit(rawExercise, fromUnit, unit);
    for (const set of converted.sets ?? []) {
      const kind = detectSetPr(set, baseline);
      if (!kind || !set.weight || !set.reps) continue;

      const e1rm = Math.round(set.weight * (36 / (37 - Math.min(set.reps, 36))) * 10) / 10;
      const value = kind === "weight" ? Math.round(set.weight * 10) / 10 : e1rm;
      const previousBest =
        kind === "weight"
          ? Math.round(baseline.bestWeight * 10) / 10
          : Math.round(baseline.bestE1rm * 10) / 10;
      const setLabel = `${Math.round(set.weight * 100) / 100} × ${set.reps}`;

      const existing = prsByKey.get(key);
      if (
        !existing ||
        (kind === "weight" && existing.kind !== "weight") ||
        (kind === existing.kind && value > existing.value)
      ) {
        prsByKey.set(key, {
          exerciseName: trimmed,
          kind,
          value,
          previousBest,
          setLabel,
        });
      }
    }
  }

  return {
    workoutName: savedWorkout.name || "Untitled session",
    date: savedWorkout.date,
    exerciseCount: savedWorkout.exercises.length,
    completedWorkingSets,
    totalVolume,
    previousVolume,
    volumeDelta,
    volumeDeltaPct,
    streakDays: calculateStreak([savedWorkout, ...priors]),
    prsHit: Array.from(prsByKey.values()),
  };
}
