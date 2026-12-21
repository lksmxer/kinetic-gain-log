// Algorithmic next-workout progression engine across Linear, Double Progression,
// and Top-Set e1RM/RIR Autoregulation. Pure functions shared across local, Drive, and APK.

import type {
  AppSettings,
  Exercise,
  ExerciseTarget,
  LiftCategory,
  ProgressionModel,
  Set as WorkoutSet,
  WeightUnit,
  Workout,
} from "@/models/workout";

export type ProgressionAction = "increase" | "hold" | "deload" | "custom" | "start";
export type ResolvedProgressionModel = Exclude<ProgressionModel, "auto">;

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
  selectedModel: ResolvedProgressionModel;
  requestedModel: ProgressionModel;
  modelReason: string;
  liftCategory: LiftCategory;
  detrainingDays: number | null;
  workingSetCount: number;
  excludedWarmupCount: number;
}

export interface ProgressionRuleDefaults {
  increment: number;
  repRangeMin: number;
  repRangeMax: number;
  targetRir: number;
}

const LOWER_COMPOUND_PATTERN =
  /\b(squat|deadlift|rdl|romanian|leg press|hip thrust|hack squat|lunge|split squat|good morning)\b/i;

const ISOLATION_PATTERN =
  /\b(curl|raise|fly|flye|extension|pushdown|pulldown|pullover|calf|shrug|crunch|face pull|rear delt|kickback|triceps?|biceps?|lateral|abduct|adduct|plank)\b/i;

const DUMBBELL_PATTERN = /\b(dumbbell|db)\b/i;

const MODEL_LABELS: Record<ResolvedProgressionModel, string> = {
  linear: "Linear",
  double: "Double Progression",
  top_set_rir: "Top-Set RIR",
};

export function formatProgressionModelLabel(
  model: ResolvedProgressionModel,
  requested: ProgressionModel = "auto"
): string {
  const base = MODEL_LABELS[model];
  return requested === "auto" ? `Auto · ${base}` : base;
}

export function normalizeExerciseKey(name: string): string {
  return name.trim().toLowerCase();
}

export function roundToIncrement(weight: number, increment: number): number {
  const step = increment > 0 ? increment : 2.5;
  const rounded = Math.round(weight / step) * step;
  return Math.round(rounded * 100) / 100;
}

export function detectLiftCategory(exerciseName: string): LiftCategory {
  const clean = exerciseName.trim();
  if (!clean) return "upper_compound";
  if (ISOLATION_PATTERN.test(clean)) return "isolation";
  if (LOWER_COMPOUND_PATTERN.test(clean)) return "lower_compound";
  return "upper_compound";
}

export function getSmartLiftPreset(
  exerciseName: string,
  unit: WeightUnit,
  lastTopWeight: number | null = null
): ProgressionRuleDefaults {
  const category = detectLiftCategory(exerciseName);
  const isDumbbell = DUMBBELL_PATTERN.test(exerciseName);

  if (category === "lower_compound") {
    const heavyThreshold = unit === "lb" ? 135 : 60;
    const isHeavy = lastTopWeight === null || lastTopWeight >= heavyThreshold;
    return {
      increment: unit === "lb" ? (isHeavy ? 10 : 5) : isHeavy ? 5 : 2.5,
      repRangeMin: 5,
      repRangeMax: 8,
      targetRir: 2,
    };
  }

  if (category === "isolation") {
    const heavyThreshold = unit === "lb" ? 45 : 20;
    const isHeavy = lastTopWeight !== null && lastTopWeight >= heavyThreshold;
    return {
      increment: unit === "lb" ? (isHeavy ? 5 : 2.5) : isHeavy ? 2 : 1,
      repRangeMin: 8,
      repRangeMax: 12,
      targetRir: 2,
    };
  }

  return {
    increment: unit === "lb" ? 5 : 2.5,
    repRangeMin: isDumbbell ? 6 : 5,
    repRangeMax: isDumbbell ? 10 : 8,
    targetRir: 2,
  };
}

export function getDefaultProgressionRule(
  unit: WeightUnit,
  settings?: Partial<AppSettings>,
  exerciseName?: string,
  lastTopWeight: number | null = null
): ProgressionRuleDefaults {
  const useSmart = settings?.useSmartLiftPresets !== false && Boolean(exerciseName?.trim());
  const smart = useSmart
    ? getSmartLiftPreset(exerciseName ?? "", unit, lastTopWeight)
    : null;
  const fallbackStep = unit === "lb" ? 5 : 2.5;

  const increment =
    settings?.progressionIncrement && settings.progressionIncrement > 0
      ? settings.progressionIncrement
      : smart?.increment ?? fallbackStep;

  const rawMin = smart?.repRangeMin ?? settings?.defaultRepRangeMin ?? 5;
  const rawMax = smart?.repRangeMax ?? settings?.defaultRepRangeMax ?? 8;
  const repRangeMin = Math.max(1, Math.min(50, rawMin));
  const repRangeMax = Math.max(repRangeMin, Math.min(50, rawMax));
  const targetRir = Math.max(
    0,
    Math.min(5, settings?.defaultTargetRir ?? smart?.targetRir ?? 2)
  );

  return { increment, repRangeMin, repRangeMax, targetRir };
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

function getSetRir(set: WorkoutSet): number | null {
  if (typeof set.rir === "number" && Number.isFinite(set.rir)) {
    return Math.max(0, Math.min(5, set.rir));
  }
  if (typeof set.rpe === "number" && Number.isFinite(set.rpe)) {
    return Math.max(0, Math.min(5, 10 - set.rpe));
  }
  return null;
}

export function estimateRirAdjusted1RM(
  weight: number,
  reps: number,
  rir: number | null
): number {
  if (weight <= 0 || reps <= 0) return 0;
  const eff = Math.min(30, Math.max(1, reps + (rir ?? 0)));
  if (eff <= 10) {
    return weight * (36 / (37 - eff));
  }
  return weight * (1 + eff / 30);
}

export function solveLoadForTarget(e1rm: number, reps: number, rir: number): number {
  if (e1rm <= 0) return 0;
  const eff = Math.min(30, Math.max(1, reps + rir));
  if (eff <= 10) {
    return e1rm * ((37 - eff) / 36);
  }
  return e1rm / (1 + eff / 30);
}

interface SessionSnapshot {
  date: string;
  updatedAt: string;
  workoutName: string;
  topWeight: number;
  topSetReps: number;
  topSetRir: number | null;
  topSetE1rm: number;
  minReps: number;
  maxReps: number;
  avgRir: number | null;
  bestSetLabel: string;
  setsSummary: string;
  workingSetCount: number;
  excludedWarmupCount: number;
  hasBackoffStructure: boolean;
}

function isolateWorkingSets(exercise: Exercise): {
  working: WorkoutSet[];
  excludedWarmupCount: number;
  hasBackoffStructure: boolean;
  topWeight: number;
} {
  const allPositive = (exercise.sets ?? []).filter(
    (s) => typeof s.weight === "number" && s.weight > 0 && s.reps > 0
  );
  if (allPositive.length === 0) {
    return { working: [], excludedWarmupCount: 0, hasBackoffStructure: false, topWeight: 0 };
  }

  const explicitWarmups = allPositive.filter((s) => s.isWarmup).length;
  const nonWarmup = allPositive.filter((s) => !s.isWarmup);
  if (nonWarmup.length === 0) {
    return {
      working: [],
      excludedWarmupCount: explicitWarmups,
      hasBackoffStructure: false,
      topWeight: 0,
    };
  }

  const completed = nonWarmup.filter((s) => s.completed);
  const candidate = completed.length > 0 ? completed : nonWarmup;

  let topWeight = 0;
  for (const s of candidate) {
    const w = s.weight ?? 0;
    if (w > topWeight) topWeight = w;
  }

  // Exclude obvious untagged warm-up/feeder sets below 72% of the session top load.
  const threshold = topWeight * 0.72;
  const aboveFeeder = candidate.filter((s) => (s.weight ?? 0) >= threshold);
  const working = candidate.length >= 2 && aboveFeeder.length >= 1 ? aboveFeeder : candidate;
  const untaggedFeeders = candidate.length - working.length;

  const hasBackoffStructure =
    working.length >= 2 &&
    working.some((s) => {
      const w = s.weight ?? 0;
      return w >= topWeight * 0.72 && w <= topWeight * 0.92;
    });

  return {
    working,
    excludedWarmupCount: explicitWarmups + untaggedFeeders,
    hasBackoffStructure,
    topWeight: Math.round(topWeight * 100) / 100,
  };
}

function summarizeExercise(
  exercise: Exercise,
  date: string,
  updatedAt: string,
  workoutName: string
): SessionSnapshot | null {
  const { working, excludedWarmupCount, hasBackoffStructure, topWeight } =
    isolateWorkingSets(exercise);
  if (working.length === 0) return null;

  const topSets = working.filter((s) => (s.weight ?? 0) === topWeight);
  const minReps = Math.min(...working.map((s) => s.reps));
  const maxReps = Math.max(...topSets.map((s) => s.reps));

  const bestTopSet = topSets.reduce((best, curr) => {
    const currScore = estimateRirAdjusted1RM(curr.weight ?? 0, curr.reps, getSetRir(curr));
    const bestScore = estimateRirAdjusted1RM(best.weight ?? 0, best.reps, getSetRir(best));
    return currScore > bestScore ? curr : best;
  }, topSets[0]);

  const topSetRir = getSetRir(bestTopSet);
  const topSetE1rm = Math.round(
    estimateRirAdjusted1RM(bestTopSet.weight ?? 0, bestTopSet.reps, topSetRir) * 10
  ) / 10;

  const rirValues: number[] = [];
  for (const s of working) {
    const r = getSetRir(s);
    if (r !== null) rirValues.push(r);
  }
  const avgRir =
    rirValues.length > 0
      ? Math.round((rirValues.reduce((sum, v) => sum + v, 0) / rirValues.length) * 10) / 10
      : null;

  const bestSetLabel = `${formatNumber(bestTopSet.weight ?? 0)} x ${bestTopSet.reps}`;
  const setsSummary = working
    .slice(0, 6)
    .map((s) => `${formatNumber(s.weight ?? 0)}x${s.reps}`)
    .join(", ");

  return {
    date,
    updatedAt,
    workoutName,
    topWeight,
    topSetReps: bestTopSet.reps,
    topSetRir,
    topSetE1rm,
    minReps,
    maxReps,
    avgRir,
    bestSetLabel,
    setsSummary: working.length > 6 ? `${setsSummary}, +${working.length - 6}` : setsSummary,
    workingSetCount: working.length,
    excludedWarmupCount,
    hasBackoffStructure,
  };
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function computeDaysBetweenIso(fromIso: string, toIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return null;
  }
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  const diff = Math.floor((toUtc - fromUtc) / 86_400_000);
  return diff >= 0 ? diff : 0;
}

export function selectProgressionModel(
  history: SessionSnapshot[],
  category: LiftCategory,
  targetRir: number,
  requestedModel: ProgressionModel = "auto"
): { selectedModel: ResolvedProgressionModel; modelReason: string } {
  if (requestedModel !== "auto") {
    return {
      selectedModel: requestedModel,
      modelReason: `Pinned to ${MODEL_LABELS[requestedModel]} in this lift's rule.`,
    };
  }

  const latest = history[0];
  const previous = history[1];
  if (!latest) {
    return {
      selectedModel: "double",
      modelReason: "Auto defaults to Double Progression until you log a baseline session.",
    };
  }

  // 1. Top-Set RIR fits top-set/back-off layouts, heavy strength ranges, or slower intermediate gains.
  if (latest.hasBackoffStructure) {
    return {
      selectedModel: "top_set_rir",
      modelReason: "Auto selected Top-Set RIR because this session pairs a top set with lighter back-off sets.",
    };
  }

  if (category !== "isolation" && latest.topSetReps <= 5 && latest.topSetRir !== null) {
    return {
      selectedModel: "top_set_rir",
      modelReason: "Auto selected Top-Set RIR for low-rep compound strength work with RIR logged.",
    };
  }

  if (history.length >= 4 && latest.avgRir !== null) {
    const oldest = history[Math.min(3, history.length - 1)];
    if (oldest.topSetE1rm > 0) {
      const gainPct = ((latest.topSetE1rm - oldest.topSetE1rm) / oldest.topSetE1rm) * 100;
      if (gainPct < 2.5) {
        return {
          selectedModel: "top_set_rir",
          modelReason: "Auto selected Top-Set RIR because recent e1RM progression slowed below 2.5%.",
        };
      }
    }
  }

  // 2. Linear fits early straight-set compounds with comfortable RIR or rapid e1RM momentum.
  if (category !== "isolation") {
    const comfortRir = Math.max(1.5, targetRir - 0.5);
    const earlyStraightSets =
      history.length <= 3 && latest.avgRir !== null && latest.avgRir >= comfortRir;
    const rapidMomentum =
      Boolean(previous && previous.topSetE1rm > 0) &&
      latest.avgRir !== null &&
      latest.avgRir >= 1.5 &&
      ((latest.topSetE1rm - (previous?.topSetE1rm ?? 0)) / (previous?.topSetE1rm ?? 1)) * 100 >= 3.5;

    if (earlyStraightSets || rapidMomentum) {
      return {
        selectedModel: "linear",
        modelReason: rapidMomentum
          ? "Auto selected Linear because estimated 1RM rose strongly with reps in reserve."
          : "Auto selected Linear for an early-stage compound lift with comfortable RIR.",
      };
    }
  }

  return {
    selectedModel: "double",
    modelReason:
      category === "isolation"
        ? "Auto selected Double Progression for joint-friendly rep building on isolation lifts."
        : "Auto selected Double Progression for steady straight-set rep and load progression.",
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
  referenceDate?: string;
}

export function calculateNextWeightRecommendation({
  exerciseName,
  workouts,
  unit,
  settings,
  target,
  excludeWorkoutId,
  previewExercise,
  referenceDate,
}: RecommendationParams): NextWeightRecommendation {
  const trimmedName = exerciseName.trim();
  const key = normalizeExerciseKey(trimmedName);
  const liftCategory = detectLiftCategory(trimmedName);
  const requestedModel: ProgressionModel = target?.progressionModel ?? "auto";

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
      const fromUnit = workout.unit ?? unit;
      const factor = fromUnit === unit ? 1 : unit === "lb" ? 2.20462 : 1 / 2.20462;
      const combined: Exercise = {
        id: matching[0].id,
        name: trimmedName,
        sets: matching.flatMap((ex) =>
          (ex.sets ?? []).map((s) =>
            factor === 1 || typeof s.weight !== "number"
              ? s
              : { ...s, weight: Math.round(s.weight * factor * 4) / 4 }
          )
        ),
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

  const defaults = getDefaultProgressionRule(unit, settings, trimmedName, latest?.topWeight ?? null);
  const increment = target?.increment && target.increment > 0 ? target.increment : defaults.increment;
  const targetRepsMin = target?.repRangeMin ?? defaults.repRangeMin;
  const targetRepsMax = Math.max(targetRepsMin, target?.repRangeMax ?? defaults.repRangeMax);
  const targetRir = target?.targetRir ?? defaults.targetRir;
  const hasCustomRule = Boolean(target);

  const { selectedModel, modelReason } = selectProgressionModel(
    history,
    liftCategory,
    targetRir,
    requestedModel
  );

  const baseMeta = {
    exerciseName: trimmedName || target?.exerciseName || "",
    targetRepsMin,
    targetRepsMax,
    targetRir,
    increment,
    lastWeight: latest?.topWeight ?? null,
    lastBestSetLabel: latest?.bestSetLabel ?? null,
    lastSetsSummary: latest?.setsSummary ?? null,
    lastAvgRir: latest?.avgRir ?? null,
    lastDate: latest?.date ?? null,
    lastWorkoutName: latest?.workoutName ?? null,
    sessionCount,
    hasCustomRule,
    selectedModel,
    requestedModel,
    modelReason,
    liftCategory,
    detrainingDays: null as number | null,
    workingSetCount: latest?.workingSetCount ?? 0,
    excludedWarmupCount: latest?.excludedWarmupCount ?? 0,
  };

  if (target?.manualTargetWeight && target.manualTargetWeight > 0) {
    const manual = Math.round(target.manualTargetWeight * 100) / 100;
    const delta = latest ? Math.round((manual - latest.topWeight) * 100) / 100 : 0;
    return {
      ...baseMeta,
      action: "custom",
      recommendedWeight: manual,
      deltaWeight: delta,
      suggestedReps: targetRepsMin,
      reason: latest
        ? `Pinned custom target weight (last top set ${formatNumber(latest.topWeight)} ${unit}).`
        : "Pinned custom target weight.",
      hasCustomRule: true,
    };
  }

  if (!latest) {
    return {
      ...baseMeta,
      action: "start",
      recommendedWeight: null,
      deltaWeight: 0,
      suggestedReps: targetRepsMin,
      reason: "Log one session with weight and reps to calculate a target load.",
    };
  }

  // Gentle detraining check for gaps of 14+ days (skipped during live "Today" previews).
  const todayIso = referenceDate ?? getLocalTodayIso();
  const daysSinceLast = latest.date === "Today" ? null : computeDaysBetweenIso(latest.date, todayIso);
  if (daysSinceLast !== null && daysSinceLast >= 28) {
    const rawDrop = Math.max(increment, roundToIncrement(latest.topWeight * 0.1, increment));
    const recommendedWeight = Math.max(
      increment,
      Math.round(roundToIncrement(latest.topWeight - rawDrop, increment) * 100) / 100
    );
    const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;
    return {
      ...baseMeta,
      detrainingDays: daysSinceLast,
      action: "deload",
      recommendedWeight,
      deltaWeight,
      suggestedReps: targetRepsMin,
      reason: `${daysSinceLast} days since last session. Drop 10% (${formatNumber(Math.abs(deltaWeight))} ${unit}) to ramp back in safely.`,
    };
  }

  if (daysSinceLast !== null && daysSinceLast >= 14) {
    if (latest.avgRir !== null && latest.avgRir <= 1.5) {
      const rawDrop = Math.max(increment, roundToIncrement(latest.topWeight * 0.05, increment));
      const recommendedWeight = Math.max(
        increment,
        Math.round(roundToIncrement(latest.topWeight - rawDrop, increment) * 100) / 100
      );
      const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;
      return {
        ...baseMeta,
        detrainingDays: daysSinceLast,
        action: "deload",
        recommendedWeight,
        deltaWeight,
        suggestedReps: targetRepsMin,
        reason: `${daysSinceLast} days since last session at avg RIR ${latest.avgRir}. Ease down ${formatNumber(Math.abs(deltaWeight))} ${unit} to rebuild momentum.`,
      };
    }
    return {
      ...baseMeta,
      detrainingDays: daysSinceLast,
      action: "hold",
      recommendedWeight: latest.topWeight,
      deltaWeight: 0,
      suggestedReps: targetRepsMin,
      reason: `${daysSinceLast} days since last session. Hold ${formatNumber(latest.topWeight)} ${unit} at ${targetRepsMin} reps before adding load.`,
    };
  }

  // Two-session stall and off-target deload buffer so one rough day holds instead of deloading.
  const latestMissedMin = latest.maxReps < targetRepsMin;
  const previousMissedMin = Boolean(previous && previous.maxReps < targetRepsMin);
  const latestNearFailureStall = Boolean(
    previous &&
      latest.topWeight >= previous.topWeight &&
      latest.maxReps <= previous.maxReps &&
      latest.avgRir !== null &&
      latest.avgRir <= 0.5
  );
  const twoConsecutiveOffTarget = latestMissedMin && (previousMissedMin || latestNearFailureStall);

  if (twoConsecutiveOffTarget || (latestNearFailureStall && previous?.avgRir !== null && (previous?.avgRir ?? 5) <= 1)) {
    const rawDrop = Math.max(increment, roundToIncrement(latest.topWeight * 0.05, increment));
    const recommendedWeight = Math.max(
      increment,
      Math.round(roundToIncrement(latest.topWeight - rawDrop, increment) * 100) / 100
    );
    const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;
    const reason = latestNearFailureStall && !latestMissedMin
      ? `Two stalled sessions at ${formatNumber(latest.topWeight)} ${unit} near failure. Drop ${formatNumber(Math.abs(deltaWeight))} ${unit} to reset bar speed.`
      : `Two sessions below ${targetRepsMin} reps. Drop ${formatNumber(Math.abs(deltaWeight))} ${unit} and rebuild from ${targetRepsMin} reps.`;
    return {
      ...baseMeta,
      action: "deload",
      recommendedWeight,
      deltaWeight,
      suggestedReps: targetRepsMin,
      reason,
    };
  }

  if (latestMissedMin) {
    return {
      ...baseMeta,
      action: "hold",
      recommendedWeight: latest.topWeight,
      deltaWeight: 0,
      suggestedReps: targetRepsMin,
      reason: `One off-target session (${latest.maxReps} reps, below ${targetRepsMin}). Hold ${formatNumber(latest.topWeight)} ${unit} once before deloading.`,
    };
  }

  // Model-specific progression calculation.
  if (selectedModel === "top_set_rir") {
    const topRir = latest.topSetRir ?? latest.avgRir ?? targetRir;
    const targetReps = Math.min(targetRepsMax, Math.max(targetRepsMin, latest.topSetReps));
    const solved = solveLoadForTarget(latest.topSetE1rm, targetReps, targetRir);
    const maxStep = Math.max(increment, roundToIncrement(latest.topWeight * 0.075, increment));
    const roundedSolved = roundToIncrement(solved, increment);
    const clampedLoad = Math.max(
      Math.max(increment, roundToIncrement(latest.topWeight - increment, increment)),
      Math.min(latest.topWeight + maxStep, roundedSolved)
    );
    const finalWeight = Math.round(clampedLoad * 100) / 100;
    const deltaWeight = Math.round((finalWeight - latest.topWeight) * 100) / 100;

    if (deltaWeight > 0) {
      return {
        ...baseMeta,
        action: "increase",
        recommendedWeight: finalWeight,
        deltaWeight,
        suggestedReps: targetReps,
        reason: `Top set e1RM ${formatNumber(latest.topSetE1rm)} ${unit} (RIR ${topRir}) supports +${formatNumber(deltaWeight)} ${unit} at ${targetReps} reps (target RIR ${targetRir}).`,
      };
    }

    if (deltaWeight < 0 && topRir <= 0.5 && previous && previous.topWeight >= latest.topWeight) {
      return {
        ...baseMeta,
        action: "deload",
        recommendedWeight: finalWeight,
        deltaWeight,
        suggestedReps: targetReps,
        reason: `Top set ran close to failure (RIR ${topRir}). Pull back ${formatNumber(Math.abs(deltaWeight))} ${unit} to hit target RIR ${targetRir}.`,
      };
    }

    const nextReps = Math.min(targetRepsMax, targetReps + (topRir >= targetRir ? 1 : 0));
    return {
      ...baseMeta,
      action: "hold",
      recommendedWeight: latest.topWeight,
      deltaWeight: 0,
      suggestedReps: nextReps,
      reason: `Hold ${formatNumber(latest.topWeight)} ${unit} and aim for ${nextReps} reps at target RIR ${targetRir} (e1RM ${formatNumber(latest.topSetE1rm)} ${unit}).`,
    };
  }

  if (selectedModel === "linear") {
    const comfort = latest.avgRir === null || latest.avgRir >= Math.max(1, targetRir - 0.5);
    const hitMinReps = latest.minReps >= targetRepsMin;
    if (hitMinReps && comfort) {
      const largeJump =
        latest.avgRir !== null && latest.avgRir >= targetRir + 2 && latest.minReps >= targetRepsMin;
      const maxStep = Math.max(increment, roundToIncrement(latest.topWeight * 0.1, increment));
      const step = largeJump ? Math.min(increment * 2, maxStep) : increment;
      const recommendedWeight =
        Math.round(roundToIncrement(latest.topWeight + step, increment) * 100) / 100;
      const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;
      return {
        ...baseMeta,
        action: "increase",
        recommendedWeight,
        deltaWeight,
        suggestedReps: targetRepsMin,
        reason:
          latest.avgRir !== null
            ? `Linear progression: working sets hit ${targetRepsMin}+ reps at avg RIR ${latest.avgRir}. Add ${formatNumber(deltaWeight)} ${unit}.`
            : `Linear progression: working sets hit ${targetRepsMin}+ reps. Add ${formatNumber(deltaWeight)} ${unit}.`,
      };
    }
    const nextReps = Math.min(targetRepsMax, Math.max(targetRepsMin, latest.minReps + 1));
    return {
      ...baseMeta,
      action: "hold",
      recommendedWeight: latest.topWeight,
      deltaWeight: 0,
      suggestedReps: nextReps,
      reason: `Hold ${formatNumber(latest.topWeight)} ${unit} and bring working sets up cleanly before the next ${formatNumber(increment)} ${unit} step.`,
    };
  }

  // Default: Double Progression across working sets.
  const hitTopReps =
    latest.minReps >= targetRepsMax && (latest.avgRir === null || latest.avgRir >= 0.5);
  const highRirHeadroom =
    latest.minReps >= targetRepsMin &&
    latest.avgRir !== null &&
    latest.avgRir >= targetRir + 1;

  if (hitTopReps || highRirHeadroom) {
    const largeJump =
      latest.avgRir !== null && latest.avgRir >= targetRir + 2 && latest.minReps >= targetRepsMin;
    const maxStep = Math.max(increment, roundToIncrement(latest.topWeight * 0.1, increment));
    const step = largeJump ? Math.min(increment * 2, maxStep) : increment;
    const recommendedWeight =
      Math.round(roundToIncrement(latest.topWeight + step, increment) * 100) / 100;
    const deltaWeight = Math.round((recommendedWeight - latest.topWeight) * 100) / 100;

    let reason: string;
    if (hitTopReps && latest.avgRir !== null) {
      reason = `All working sets hit ${targetRepsMax}+ reps at avg RIR ${latest.avgRir}. Add ${formatNumber(deltaWeight)} ${unit} and restart at ${targetRepsMin} reps.`;
    } else if (hitTopReps) {
      reason = `All working sets hit ${targetRepsMax}+ reps. Add ${formatNumber(deltaWeight)} ${unit} and restart at ${targetRepsMin} reps.`;
    } else {
      reason = `Avg RIR ${latest.avgRir} beat target RIR ${targetRir}. Add ${formatNumber(deltaWeight)} ${unit} at ${targetRepsMin} reps.`;
    }

    return {
      ...baseMeta,
      action: "increase",
      recommendedWeight,
      deltaWeight,
      suggestedReps: targetRepsMin,
      reason,
    };
  }

  const suggestedReps = Math.min(targetRepsMax, Math.max(targetRepsMin, latest.minReps + 1));
  const rirNote = latest.avgRir !== null ? ` at avg RIR ${latest.avgRir}` : "";
  return {
    ...baseMeta,
    action: "hold",
    recommendedWeight: latest.topWeight,
    deltaWeight: 0,
    suggestedReps,
    reason: `Hold ${formatNumber(latest.topWeight)} ${unit} and aim for ${suggestedReps} reps${rirNote} before adding ${formatNumber(increment)} ${unit}.`,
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
  settings?: Partial<AppSettings>,
  referenceDate?: string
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
      referenceDate,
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
  makeSetId: () => string = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  referenceDate?: string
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
      referenceDate,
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
        s.completed || s.isWarmup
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
