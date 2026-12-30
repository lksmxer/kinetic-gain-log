import React, { useEffect, useMemo, useState, memo } from "react";
import type {
  AppSettings,
  EffortScale,
  Exercise,
  ExerciseTarget,
  ProgressionModel,
  Set as WorkoutSet,
  WeightUnit,
  Workout,
} from "@/models/workout";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Equal,
  Flame,
  History,
  Minus,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { cn, createId } from "@/lib/utils";
import {
  calculateOneRepMax,
  calculatePlatesPerSide,
  detectSetPr,
  generateWarmupSets,
  type ExercisePrBaseline,
} from "@/utils/workoutCalculations";
import {
  calculateNextWeightRecommendation,
  formatProgressionModelLabel,
  type NextWeightRecommendation,
  type ProgressionAction,
} from "@/utils/progressionEngine";

const MODEL_OPTIONS: { id: ProgressionModel; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "double", label: "Double" },
  { id: "top_set_rir", label: "Top-Set RIR" },
  { id: "linear", label: "Linear" },
];

function formatCompact(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

function getActionMeta(action: ProgressionAction, deltaWeight: number, unit: WeightUnit) {
  switch (action) {
    case "increase":
      return {
        label: `+${formatCompact(deltaWeight)} ${unit} Increase`,
        colorClass: "text-positive bg-surface-track",
        Icon: ArrowUpRight,
      };
    case "deload":
      return {
        label: `${formatCompact(deltaWeight)} ${unit} Deload`,
        colorClass: "text-warning bg-surface-track",
        Icon: ArrowDownRight,
      };
    case "custom":
      return {
        label: "Pinned target",
        colorClass: "text-accent-text bg-surface-track",
        Icon: SlidersHorizontal,
      };
    case "hold":
      return {
        label: "Hold and add reps",
        colorClass: "text-ink-soft bg-surface-track",
        Icon: Equal,
      };
    default:
      return {
        label: "Needs 1 session",
        colorClass: "text-ink-muted bg-surface-track",
        Icon: Equal,
      };
  }
}

interface ExerciseItemProps {
  exercise: Exercise;
  unit: WeightUnit;
  effortScale?: EffortScale;
  warmupRounding?: number;
  recommendation?: NextWeightRecommendation | null;
  workouts?: Workout[];
  settings?: AppSettings;
  workoutId?: string;
  savedTarget?: ExerciseTarget;
  previousSets?: WorkoutSet[];
  prBaseline?: ExercisePrBaseline;
  onRequestPicker: (exerciseId: string, currentName: string) => void;
  onOpenHistory?: (exerciseName: string) => void;
  onSaveTarget?: (target: Omit<ExerciseTarget, "updatedAt">) => void;
  onResetTarget?: (exerciseName: string) => void;
  onUpdate: (exercise: Exercise) => void;
  onDelete: (id: string) => void;
  onSetCompleted?: () => void;
}

const ExerciseItem: React.FC<ExerciseItemProps> = memo(
  ({
    exercise,
    unit,
    effortScale = "rir",
    warmupRounding = 5,
    recommendation = null,
    workouts,
    settings,
    workoutId,
    savedTarget,
    previousSets,
    prBaseline,
    onRequestPicker,
    onOpenHistory,
    onSaveTarget,
    onResetTarget,
    onUpdate,
    onDelete,
    onSetCompleted,
  }) => {
    const [expanded, setExpanded] = useState(true);
    const [showWarmupSets, setShowWarmupSets] = useState(false);
    const [showPlates, setShowPlates] = useState(false);
    const [showRuleEditor, setShowRuleEditor] = useState(false);
    const [showMoreMenu, setShowMoreMenu] = useState(false);

    useEffect(() => {
      if (!showMoreMenu) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setShowMoreMenu(false);
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [showMoreMenu]);

    const activeIncrement =
      savedTarget?.increment ?? recommendation?.increment ?? (unit === "lb" ? 5 : 2.5);

    const [stepDraft, setStepDraft] = useState<string>(String(activeIncrement));
    const [minRepsDraft, setMinRepsDraft] = useState<string>(
      String(savedTarget?.repRangeMin ?? recommendation?.targetRepsMin ?? 5)
    );
    const [maxRepsDraft, setMaxRepsDraft] = useState<string>(
      String(savedTarget?.repRangeMax ?? recommendation?.targetRepsMax ?? 8)
    );
    const [targetRirDraft, setTargetRirDraft] = useState<string>(
      String(savedTarget?.targetRir ?? recommendation?.targetRir ?? 2)
    );
    const [manualWeightDraft, setManualWeightDraft] = useState<string>(
      savedTarget?.manualTargetWeight ? String(savedTarget.manualTargetWeight) : ""
    );
    const [modelDraft, setModelDraft] = useState<ProgressionModel>(
      savedTarget?.progressionModel ?? "auto"
    );

    const handleToggleRuleEditor = () => {
      if (!showRuleEditor) {
        setStepDraft(String(activeIncrement));
        setMinRepsDraft(String(savedTarget?.repRangeMin ?? recommendation?.targetRepsMin ?? 5));
        setMaxRepsDraft(String(savedTarget?.repRangeMax ?? recommendation?.targetRepsMax ?? 8));
        setTargetRirDraft(String(savedTarget?.targetRir ?? recommendation?.targetRir ?? 2));
        setManualWeightDraft(
          savedTarget?.manualTargetWeight ? String(savedTarget.manualTargetWeight) : ""
        );
        setModelDraft(savedTarget?.progressionModel ?? "auto");
        setShowRuleEditor(true);
      } else {
        setShowRuleEditor(false);
      }
    };

    const handleNotesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate({ ...exercise, notes: e.target.value });
    };

    const addSet = (asWarmup = false) => {
      const workingSets = exercise.sets.filter((s) => !s.isWarmup);
      const previous = asWarmup
        ? exercise.sets[exercise.sets.length - 1]
        : workingSets[workingSets.length - 1] ?? exercise.sets[exercise.sets.length - 1];
      const defaultWeight = asWarmup
        ? 0
        : previous?.weight && previous.weight > 0
        ? previous.weight
        : recommendation?.recommendedWeight ?? 0;
      const defaultReps = asWarmup
        ? 8
        : previous?.reps && previous.reps > 0
        ? previous.reps
        : recommendation?.suggestedReps ?? 0;
      const defaultRir = previous?.rir ?? recommendation?.targetRir ?? 2;
      const defaultRpe = previous?.rpe ?? Math.max(5, Math.min(10, 10 - defaultRir));

      const newSet: WorkoutSet = {
        id: createId(),
        reps: defaultReps,
        weight: defaultWeight,
        rir: defaultRir,
        rpe: defaultRpe,
        isWarmup: asWarmup ? true : undefined,
        completed: false,
      };
      onUpdate({
        ...exercise,
        sets: [...exercise.sets, newSet],
      });
    };

    const handleUseTarget = () => {
      if (!recommendation || recommendation.recommendedWeight === null) return;
      const targetW = recommendation.recommendedWeight;
      const targetReps = recommendation.suggestedReps;
      const targetRir = recommendation.targetRir;
      const targetRpe = Math.max(5, Math.min(10, 10 - targetRir));

      const hasUncompletedWorking = exercise.sets.some((s) => !s.completed && !s.isWarmup);
      if (exercise.sets.length === 0 || !hasUncompletedWorking) {
        onUpdate({
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              id: createId(),
              weight: targetW,
              reps: targetReps,
              rir: targetRir,
              rpe: targetRpe,
              completed: false,
            },
          ],
        });
        return;
      }

      onUpdate({
        ...exercise,
        sets: exercise.sets.map((s) =>
          s.completed || s.isWarmup
            ? s
            : {
                ...s,
                weight: targetW,
                reps: targetReps,
                rir: targetRir,
                rpe: targetRpe,
              }
        ),
      });
    };

    const handleSaveRule = (e: React.FormEvent) => {
      e.preventDefault();
      if (!onSaveTarget || !exercise.name.trim()) return;
      const parsedStep = parseFloat(stepDraft);
      const parsedMin = parseInt(minRepsDraft, 10);
      const parsedMax = parseInt(maxRepsDraft, 10);
      const parsedRir = parseFloat(targetRirDraft);
      const parsedManual = manualWeightDraft.trim() ? parseFloat(manualWeightDraft) : undefined;

      const increment =
        Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : activeIncrement;
      const repRangeMin =
        Number.isFinite(parsedMin) && parsedMin >= 1 ? Math.min(50, parsedMin) : 5;
      const repRangeMax =
        Number.isFinite(parsedMax) && parsedMax >= repRangeMin
          ? Math.min(50, parsedMax)
          : Math.max(repRangeMin, 8);
      const targetRir =
        Number.isFinite(parsedRir) && parsedRir >= 0 ? Math.min(5, parsedRir) : 2;
      const manualTargetWeight =
        parsedManual !== undefined && Number.isFinite(parsedManual) && parsedManual > 0
          ? parsedManual
          : undefined;

      onSaveTarget({
        exerciseName: exercise.name.trim(),
        increment,
        repRangeMin,
        repRangeMax,
        targetRir,
        manualTargetWeight,
        progressionModel: modelDraft,
      });
      setShowRuleEditor(false);
    };

    const updateSet = (updated: WorkoutSet) => {
      onUpdate({
        ...exercise,
        sets: exercise.sets.map((s) => (s.id === updated.id ? updated : s)),
      });
    };

    const deleteSet = (setId: string) => {
      onUpdate({
        ...exercise,
        sets: exercise.sets.filter((s) => s.id !== setId),
      });
    };

    const metrics = useMemo(() => {
      let workingCount = 0;
      let completedWorking = 0;
      let warmupCount = 0;
      let volume = 0;
      let heaviestWeight = 0;
      let topSetLabel = "";
      let topSetScore = 0;

      for (const s of exercise.sets) {
        if (s.isWarmup) {
          warmupCount++;
          continue;
        }
        workingCount++;
        if (s.completed) completedWorking++;
        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        if (w > 0 && r > 0) {
          volume += w * r;
          const score = w * r;
          if (score > topSetScore) {
            topSetScore = score;
            topSetLabel = `${formatCompact(w)} ${unit} x ${r}`;
          }
        }
        if (w > heaviestWeight) heaviestWeight = w;
      }

      return {
        workingCount,
        completedWorking,
        warmupCount,
        volume: Math.round(volume * 100) / 100,
        heaviestWeight,
        topSetLabel,
      };
    }, [exercise.sets, unit]);

    const e1rm = useMemo(() => calculateOneRepMax(exercise), [exercise]);
    const warmupBaseWeight =
      metrics.heaviestWeight > 0
        ? metrics.heaviestWeight
        : recommendation?.recommendedWeight ?? 0;
    const warmupSets = useMemo(
      () => (warmupBaseWeight > 0 ? generateWarmupSets(warmupBaseWeight, warmupRounding) : []),
      [warmupBaseWeight, warmupRounding]
    );
    const plateLoadout = useMemo(
      () => (warmupBaseWeight > 0 ? calculatePlatesPerSide(warmupBaseWeight, unit) : null),
      [warmupBaseWeight, unit]
    );

    const nextSessionPreview = useMemo(() => {
      const trimmed = exercise.name.trim();
      if (!trimmed || !workouts || !settings) return null;
      const hasWorkingSets = exercise.sets.some(
        (s) => !s.isWarmup && (s.weight ?? 0) > 0 && s.reps > 0
      );
      if (!hasWorkingSets) return null;
      return calculateNextWeightRecommendation({
        exerciseName: trimmed,
        workouts,
        unit,
        settings,
        target: savedTarget,
        excludeWorkoutId: workoutId,
        previewExercise: exercise,
      });
    }, [exercise, workouts, unit, settings, savedTarget, workoutId]);

    const actionMeta = recommendation
      ? getActionMeta(recommendation.action, recommendation.deltaWeight, unit)
      : null;

    let workingIndexCounter = 0;

    return (
      <article className="m3-card">
        <div className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRequestPicker(exercise.id, exercise.name)}
              aria-label={exercise.name ? `Change exercise ${exercise.name}` : "Choose exercise"}
              className="flex-1 min-w-0 h-[48px] px-4 rounded-[16px] bg-surface-low hover:bg-toggle text-left flex items-center justify-between gap-2 transition-colors"
            >
              <span
                className={cn(
                  "type-title truncate",
                  exercise.name.trim() ? "text-ink" : "text-ink-muted font-medium"
                )}
              >
                {exercise.name.trim() || "Choose an exercise"}
              </span>
              <Search size={16} className="text-ink-muted shrink-0" aria-hidden="true" />
            </button>

            <div className="flex items-center justify-end gap-1.5 shrink-0">
              {warmupBaseWeight > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPlates((v) => !v)}
                    aria-label={showPlates ? "Hide plate calculator" : "Show plate calculator"}
                    aria-pressed={showPlates}
                    className={cn(
                      "hidden sm:inline-flex h-[44px] w-[44px] rounded-full items-center justify-center transition-colors",
                      showPlates
                        ? "bg-primary text-on-primary"
                        : "bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                    )}
                  >
                    <Calculator size={17} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowWarmupSets((v) => !v)}
                    aria-label={showWarmupSets ? "Hide warm-up sets" : "Show warm-up sets"}
                    aria-pressed={showWarmupSets}
                    className={cn(
                      "hidden sm:inline-flex h-[44px] w-[44px] rounded-full items-center justify-center transition-colors",
                      showWarmupSets
                        ? "bg-primary text-on-primary"
                        : "bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                    )}
                  >
                    <Flame size={17} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                </>
              ) : null}

              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? "Collapse exercise" : "Expand exercise"}
                aria-expanded={expanded}
                className="h-[44px] w-[44px] rounded-full bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
              >
                {expanded ? (
                  <ChevronUp size={18} strokeWidth={1.9} aria-hidden="true" />
                ) : (
                  <ChevronDown size={18} strokeWidth={1.9} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onDelete(exercise.id)}
                aria-label="Delete exercise"
                className="hidden sm:inline-flex h-[44px] w-[44px] rounded-full bg-surface-low text-ink-inactive hover:text-danger hover:bg-toggle items-center justify-center transition-colors"
              >
                <Trash2 size={17} strokeWidth={1.8} aria-hidden="true" />
              </button>

              <div className="relative sm:hidden">
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((v) => !v)}
                  aria-label="More exercise actions"
                  aria-expanded={showMoreMenu}
                  className="h-[44px] w-[44px] rounded-full bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
                >
                  <MoreVertical size={17} strokeWidth={1.9} aria-hidden="true" />
                </button>
                {showMoreMenu ? (
                  <>
                    <div
                      aria-hidden="true"
                      className="fixed inset-0 z-40"
                      onClick={() => setShowMoreMenu(false)}
                    />
                    <div
                      role="menu"
                      className="absolute right-0 top-[48px] z-50 min-w-[180px] rounded-[16px] bg-surface-highest border border-hairline shadow-stuck p-1.5 flex flex-col gap-0.5"
                    >
                      {warmupBaseWeight > 0 ? (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShowPlates((v) => !v);
                              setShowMoreMenu(false);
                            }}
                            className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                          >
                            <Calculator size={16} aria-hidden="true" />
                            {showPlates ? "Hide plates" : "Plates"}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setShowWarmupSets((v) => !v);
                              setShowMoreMenu(false);
                            }}
                            className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                          >
                            <Flame size={16} aria-hidden="true" />
                            {showWarmupSets ? "Hide warm-up" : "Warm-up"}
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowMoreMenu(false);
                          onDelete(exercise.id);
                        }}
                        className="h-[44px] px-3 rounded-[12px] text-left type-tab text-danger hover:bg-toggle inline-flex items-center gap-2.5"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* Summary bar stays visible when collapsed so finished lifts read cleanly. */}
          <div className="flex flex-wrap items-center gap-2 type-key text-ink-muted tabular-nums">
            <span className="inline-flex items-center h-[26px] px-2.5 rounded-[10px] bg-surface-low text-ink-soft">
              {metrics.completedWorking}/{metrics.workingCount} working
            </span>
            {metrics.warmupCount > 0 ? (
              <span className="inline-flex items-center h-[26px] px-2.5 rounded-[10px] bg-surface-low text-ink-subtle">
                {metrics.warmupCount} warm-up
              </span>
            ) : null}
            {metrics.volume > 0 ? (
              <span>{metrics.volume.toLocaleString()} {unit} vol</span>
            ) : null}
            {metrics.topSetLabel && !expanded ? (
              <span className="text-ink-soft">Top: {metrics.topSetLabel}</span>
            ) : null}
            {e1rm ? (
              <span className="inline-flex items-center h-[26px] px-2.5 rounded-[10px] bg-primary-container text-on-primary-container">
                e1RM {formatCompact(Math.round(e1rm * 10) / 10)} {unit}
              </span>
            ) : null}
            {!expanded && nextSessionPreview?.recommendedWeight ? (
              <span className="text-accent-text">
                Next: {formatCompact(nextSessionPreview.recommendedWeight)} {unit} x{" "}
                {nextSessionPreview.suggestedReps}
              </span>
            ) : null}
          </div>
        </div>

        {expanded ? (
          <div className="px-4 pb-5 sm:px-5 space-y-4">
            {exercise.name.trim() && recommendation && actionMeta ? (
              <div className="rounded-[20px] bg-surface-low p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 h-[28px] px-2.5 rounded-[10px] type-key",
                          actionMeta.colorClass
                        )}
                      >
                        <actionMeta.Icon size={13} strokeWidth={2} aria-hidden="true" />
                        {actionMeta.label}
                      </span>

                      <span className="inline-flex items-center h-[28px] px-2.5 rounded-[10px] bg-secondary-container text-on-secondary-container type-key">
                        {formatProgressionModelLabel(
                          recommendation.selectedModel,
                          recommendation.requestedModel
                        )}
                      </span>
                    </div>

                    <p className="type-subtitle text-ink tabular-nums">
                      {recommendation.recommendedWeight !== null
                        ? `Target: ${formatCompact(recommendation.recommendedWeight)} ${unit} x ${recommendation.suggestedReps} reps (RIR ${recommendation.targetRir})`
                        : `Range: ${recommendation.targetRepsMin} to ${recommendation.targetRepsMax} reps · Step ${formatCompact(recommendation.increment)} ${unit}`}
                    </p>

                    {recommendation.lastSetsSummary ? (
                      <p className="type-key text-ink-subtle tabular-nums">
                        Last ({recommendation.lastDate}): {recommendation.lastSetsSummary}
                        {recommendation.lastAvgRir !== null
                          ? ` · avg RIR ${recommendation.lastAvgRir}`
                          : ""}
                        {recommendation.excludedWarmupCount > 0
                          ? ` · ${recommendation.excludedWarmupCount} warm-up excluded`
                          : ""}
                      </p>
                    ) : null}

                    <p className="type-body-sm text-ink-muted">{recommendation.reason}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {recommendation.recommendedWeight !== null ? (
                      <button
                        type="button"
                        onClick={handleUseTarget}
                        className="h-[44px] px-4 rounded-full bg-primary text-on-primary hover:brightness-110 active:brightness-95 type-button-link inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        Use target
                      </button>
                    ) : null}
                    {onSaveTarget ? (
                      <button
                        type="button"
                        onClick={handleToggleRuleEditor}
                        aria-expanded={showRuleEditor}
                        className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <SlidersHorizontal size={14} strokeWidth={1.9} aria-hidden="true" />
                        Rule
                      </button>
                    ) : null}
                  </div>
                </div>

                {nextSessionPreview?.recommendedWeight ? (
                  <p className="type-key text-accent-text tabular-nums pt-2 border-t border-hairline">
                    Next session preview: {formatCompact(nextSessionPreview.recommendedWeight)}{" "}
                    {unit} x {nextSessionPreview.suggestedReps} reps (
                    {nextSessionPreview.deltaWeight > 0 ? "+" : ""}
                    {formatCompact(nextSessionPreview.deltaWeight)} {unit}) ·{" "}
                    {formatProgressionModelLabel(
                      nextSessionPreview.selectedModel,
                      nextSessionPreview.requestedModel
                    )}
                  </p>
                ) : null}

                {showRuleEditor && onSaveTarget ? (
                  <form
                    onSubmit={handleSaveRule}
                    className="pt-3 border-t border-hairline space-y-3"
                  >
                    <p className="type-key text-ink-muted">{recommendation.modelReason}</p>

                    <div className="space-y-1.5">
                      <span className="type-key text-ink-muted block">Progression model</span>
                      <div className="flex flex-wrap gap-1.5">
                        {MODEL_OPTIONS.map((opt) => {
                          const active = modelDraft === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setModelDraft(opt.id)}
                              aria-pressed={active}
                              className={cn(
                                "h-[44px] px-3.5 rounded-full type-tab transition-colors",
                                active
                                  ? "bg-primary text-on-primary"
                                  : "bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <label className="block space-y-1">
                        <span className="type-key text-ink-muted">Step ({unit})</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.25"
                          min="0.25"
                          value={stepDraft}
                          onChange={(e) => setStepDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="type-key text-ink-muted">Min reps</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="50"
                          value={minRepsDraft}
                          onChange={(e) => setMinRepsDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="type-key text-ink-muted">Max reps</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="50"
                          value={maxRepsDraft}
                          onChange={(e) => setMaxRepsDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="type-key text-ink-muted">Target RIR</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          max="5"
                          value={targetRirDraft}
                          onChange={(e) => setTargetRirDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="block space-y-1 col-span-2 sm:col-span-1">
                        <span className="type-key text-ink-muted">Pin weight</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.25"
                          min="0"
                          placeholder="Auto"
                          value={manualWeightDraft}
                          onChange={(e) => setManualWeightDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums placeholder:text-ink-muted"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button-link hover:brightness-110 transition-colors"
                      >
                        Save rule
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRuleEditor(false)}
                        className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 transition-colors"
                      >
                        Cancel
                      </button>
                      {savedTarget && onResetTarget ? (
                        <button
                          type="button"
                          onClick={() => {
                            onResetTarget(exercise.name.trim());
                            setShowRuleEditor(false);
                          }}
                          className="h-[44px] px-4 rounded-full text-danger hover:bg-track type-tab inline-flex items-center gap-1 transition-colors"
                        >
                          <X size={14} aria-hidden="true" />
                          Reset to auto
                        </button>
                      ) : null}
                    </div>
                  </form>
                ) : null}
              </div>
            ) : null}

            {showPlates && plateLoadout ? (
              <div className="rounded-[20px] bg-surface-low p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-mono text-accent-text">
                    Plates per side ({plateLoadout.barWeight} {unit} bar)
                  </span>
                  <span className="type-key text-ink-muted tabular-nums">
                    Total: {formatCompact(warmupBaseWeight)} {unit}
                  </span>
                </div>
                {plateLoadout.platesPerSide.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {plateLoadout.platesPerSide.map((p) => (
                      <span
                        key={p.weight}
                        className="inline-flex items-center h-[28px] px-2.5 rounded-[10px] bg-track type-key text-ink tabular-nums"
                      >
                        {p.count} x {formatCompact(p.weight)} {unit}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="type-key text-ink-muted">Bar only (no plates needed).</p>
                )}
                {plateLoadout.remainder > 0 ? (
                  <p className="type-key text-warning tabular-nums">
                    Remainder: {formatCompact(plateLoadout.remainder)} {unit} total
                  </p>
                ) : null}
              </div>
            ) : null}

            {showWarmupSets && warmupBaseWeight > 0 ? (
              <div className="rounded-[20px] bg-surface-low p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="type-mono text-accent-text">
                    Warm-up ramp (step {warmupRounding})
                  </span>
                  <span className="type-key text-ink-muted tabular-nums">
                    {metrics.heaviestWeight > 0 ? "Top weight" : "Target weight"}:{" "}
                    {formatCompact(warmupBaseWeight)} {unit}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {warmupSets.map((set, index) => (
                    <div
                      key={index}
                      className="rounded-[16px] bg-track px-3 py-2.5"
                    >
                      <p className="type-key text-ink-muted">
                        Set {index + 1} · {[40, 60, 80, 90][index]}%
                      </p>
                      <p className="type-subtitle text-ink tabular-nums mt-0.5">
                        {formatCompact(set.weight)} {unit}
                      </p>
                      <p className="type-key text-ink-subtle tabular-nums">{set.reps} reps</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {exercise.sets.length > 0 ? (
              <div className="space-y-2">
                {exercise.sets.map((set, index) => {
                  const workingNum = set.isWarmup ? null : ++workingIndexCounter;
                  const previousSet =
                    workingNum !== null && previousSets ? previousSets[workingNum - 1] : undefined;
                  return (
                    <SetRow
                      key={set.id}
                      set={set}
                      index={index}
                      workingNum={workingNum}
                      unit={unit}
                      weightStep={activeIncrement}
                      effortScale={effortScale}
                      previousSet={previousSet}
                      prBaseline={prBaseline}
                      exerciseName={exercise.name}
                      onOpenHistory={onOpenHistory}
                      onChange={updateSet}
                      onDelete={deleteSet}
                      onCompleted={onSetCompleted}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="type-body-sm text-ink-muted text-center py-4">
                No sets logged yet. Add a working set or warm-up below.
              </p>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addSet(false)}
                  className="flex-1 sm:flex-none h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-button-link inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Plus size={15} strokeWidth={2} aria-hidden="true" />
                  Add Set
                </button>
                <button
                  type="button"
                  onClick={() => addSet(true)}
                  className="h-[44px] px-4 rounded-full bg-surface-low text-ink-soft hover:bg-toggle active:brightness-95 type-tab inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  Warm-up
                </button>
              </div>

              <input
                type="text"
                value={exercise.notes ?? ""}
                onChange={handleNotesChange}
                placeholder="Exercise note (optional)"
                aria-label="Exercise note"
                className="w-full sm:w-auto sm:flex-1 h-[44px] px-4 rounded-[16px] bg-surface-low type-body-sm text-ink placeholder:text-ink-muted focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
        ) : null}
      </article>
    );
  }
);

ExerciseItem.displayName = "ExerciseItem";

interface SetRowProps {
  set: WorkoutSet;
  index: number;
  workingNum: number | null;
  unit: WeightUnit;
  weightStep: number;
  effortScale: EffortScale;
  previousSet?: WorkoutSet;
  prBaseline?: ExercisePrBaseline;
  exerciseName: string;
  onOpenHistory?: (exerciseName: string) => void;
  onChange: (set: WorkoutSet) => void;
  onDelete: (id: string) => void;
  onCompleted?: () => void;
}

const SetRow: React.FC<SetRowProps> = memo(
  ({
    set,
    index,
    workingNum,
    unit,
    weightStep,
    effortScale,
    previousSet,
    prBaseline,
    exerciseName,
    onOpenHistory,
    onChange,
    onDelete,
    onCompleted,
  }) => {
    const handleNumberChange = (
      e: React.ChangeEvent<HTMLInputElement>,
      field: "weight" | "reps"
    ) => {
      const raw = e.target.value;
      if (raw === "") {
        onChange({ ...set, [field]: 0 });
        return;
      }
      const parsed = field === "weight" ? parseFloat(raw) : parseInt(raw, 10);
      onChange({
        ...set,
        [field]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
      });
    };

    const nudgeWeight = (dir: -1 | 1) => {
      const current = set.weight ?? 0;
      const next = Math.max(0, Math.round((current + dir * weightStep) * 100) / 100);
      onChange({ ...set, weight: next });
    };

    const nudgeReps = (dir: -1 | 1) => {
      const next = Math.max(0, (set.reps ?? 0) + dir);
      onChange({ ...set, reps: next });
    };

    const toggleWarmup = () => {
      onChange({ ...set, isWarmup: !set.isWarmup });
    };

    const handleEffortChange = (values: number[]) => {
      const val = values[0];
      if (effortScale === "rpe") {
        const rpe = val;
        const rir = Math.max(0, Math.min(5, 10 - rpe));
        onChange({ ...set, rpe, rir });
      } else {
        const rir = val;
        const rpe = Math.max(5, Math.min(10, 10 - rir));
        onChange({ ...set, rir, rpe });
      }
    };

    const handleComplete = () => {
      const nextCompleted = !set.completed;
      onChange({ ...set, completed: nextCompleted });
      if (nextCompleted && !set.isWarmup) {
        onCompleted?.();
      }
    };

    const rirVal = set.rir ?? 2;
    const rpeVal = set.rpe ?? Math.max(5, Math.min(10, 10 - rirVal));
    const sliderVal = effortScale === "rpe" ? rpeVal : rirVal;
    const sliderMin = effortScale === "rpe" ? 5 : 0;
    const sliderMax = effortScale === "rpe" ? 10 : 5;
    const effortPrimary =
      effortScale === "rpe" ? `RPE ${rpeVal}` : `RIR ${rirVal}`;
    const effortSecondary =
      effortScale === "rpe" ? `RIR ${rirVal}` : `RPE ${rpeVal}`;
    const prKind = detectSetPr(set, prBaseline);

    return (
      <div
        className={cn(
          "rounded-[18px] p-3 transition-colors space-y-2.5",
          set.completed && !set.isWarmup
            ? "surface-accent-tint text-on-primary-container"
            : "bg-surface-low text-ink",
          set.isWarmup && "opacity-85"
        )}
      >
        {/* Top line: check, warm-up toggle, delete */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
          <div className="flex items-center gap-1 shrink-0">
            <label className="flex items-center justify-center h-[44px] w-[44px] cursor-pointer">
              <Checkbox
                checked={set.completed}
                onCheckedChange={handleComplete}
                aria-label={`Mark set ${index + 1} complete`}
                className="h-5 w-5 rounded-[6px] border-key-border data-[state=checked]:bg-primary data-[state=checked]:border-primary data-[state=checked]:text-on-primary"
              />
            </label>

            <button
              type="button"
              onClick={toggleWarmup}
              aria-label={`Toggle warm-up for set ${index + 1}`}
              aria-pressed={Boolean(set.isWarmup)}
              title={set.isWarmup ? "Marked as warm-up (excluded from targets)" : "Mark as warm-up"}
              className={cn(
                "h-[44px] min-w-[44px] px-2 rounded-[12px] type-key transition-colors",
                set.isWarmup
                  ? "bg-secondary-container text-on-secondary-container font-semibold"
                  : "bg-track text-ink-soft hover:bg-toggle"
              )}
            >
              {set.isWarmup ? "W" : workingNum}
            </button>
          </div>

          {/* Weight input with +/- plate-step nudges */}
          <div className="flex items-center gap-1 flex-1 min-w-[140px] max-w-[230px]">
            <button
              type="button"
              onClick={() => nudgeWeight(-1)}
              aria-label={`Decrease weight for set ${index + 1} by ${weightStep} ${unit}`}
              className="h-[44px] w-[44px] shrink-0 rounded-[12px] bg-track hover:bg-toggle text-ink-soft inline-flex items-center justify-center transition-colors"
            >
              <Minus size={14} strokeWidth={2} aria-hidden="true" />
            </button>
            <input
              type="number"
              inputMode="decimal"
              step="0.25"
              min="0"
              value={set.weight || ""}
              onChange={(e) => handleNumberChange(e, "weight")}
              placeholder={unit}
              aria-label={`Weight for set ${index + 1}`}
              className="w-full min-w-0 h-[44px] px-1.5 text-center rounded-[12px] bg-track type-body-sm font-semibold text-ink tabular-nums placeholder:text-ink-muted focus:ring-2 focus:ring-primary appearance-none [-moz-appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={() => nudgeWeight(1)}
              aria-label={`Increase weight for set ${index + 1} by ${weightStep} ${unit}`}
              className="h-[44px] w-[44px] shrink-0 rounded-[12px] bg-track hover:bg-toggle text-ink-soft inline-flex items-center justify-center transition-colors"
            >
              <Plus size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {/* Reps input with +/- 1 nudges */}
          <div className="flex items-center gap-1 flex-1 min-w-[140px] max-w-[200px]">
            <button
              type="button"
              onClick={() => nudgeReps(-1)}
              aria-label={`Decrease reps for set ${index + 1}`}
              className="h-[44px] w-[44px] shrink-0 rounded-[12px] bg-track hover:bg-toggle text-ink-soft inline-flex items-center justify-center transition-colors"
            >
              <Minus size={14} strokeWidth={2} aria-hidden="true" />
            </button>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={set.reps || ""}
              onChange={(e) => handleNumberChange(e, "reps")}
              placeholder="Reps"
              aria-label={`Reps for set ${index + 1}`}
              className="w-full min-w-0 h-[44px] px-1.5 text-center rounded-[12px] bg-track type-body-sm font-semibold text-ink tabular-nums placeholder:text-ink-muted focus:ring-2 focus:ring-primary appearance-none [-moz-appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={() => nudgeReps(1)}
              aria-label={`Increase reps for set ${index + 1}`}
              className="h-[44px] w-[44px] shrink-0 rounded-[12px] bg-track hover:bg-toggle text-ink-soft inline-flex items-center justify-center transition-colors"
            >
              <Plus size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onDelete(set.id)}
            aria-label={`Delete set ${index + 1}`}
            className="ml-auto h-[44px] w-[44px] shrink-0 rounded-full text-ink-muted hover:text-danger hover:bg-toggle inline-flex items-center justify-center transition-colors"
          >
            <X size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Single ergonomic M3 effort slider controlled by Settings effortScale */}
        <div className="flex items-center gap-3 px-1">
          <span className="type-key text-ink-soft shrink-0 min-w-[54px] tabular-nums">
            {effortPrimary}
          </span>
          <Slider
            value={[sliderVal]}
            min={sliderMin}
            max={sliderMax}
            step={0.5}
            onValueChange={handleEffortChange}
            aria-label={`${effortScale.toUpperCase()} for set ${index + 1}`}
            className="flex-1 min-w-[80px]"
          />
          <span className="type-key text-ink-subtle shrink-0 min-w-[48px] text-right tabular-nums">
            {effortSecondary}
          </span>
        </div>

        {previousSet || prKind ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {previousSet ? (
              onOpenHistory && exerciseName.trim() ? (
                <button
                  type="button"
                  onClick={() => onOpenHistory(exerciseName)}
                  aria-label={`View recent history for ${exerciseName}`}
                  className="min-h-[44px] sm:min-h-[32px] px-2 -mx-1 self-start rounded-[10px] inline-flex items-center gap-1.5 type-key text-ink-muted hover:text-accent-text hover:bg-surface-low active:brightness-95 transition-colors tabular-nums"
                >
                  <History size={13} strokeWidth={1.9} aria-hidden="true" />
                  <span>
                    Prev: {formatCompact(previousSet.weight ?? 0)} x {previousSet.reps}
                    {previousSet.rir !== undefined
                      ? ` · ${effortScale === "rpe" ? `RPE ${previousSet.rpe ?? Math.max(5, Math.min(10, 10 - previousSet.rir))}` : `RIR ${previousSet.rir}`}`
                      : ""}
                  </span>
                </button>
              ) : (
                <p className="type-key text-ink-muted tabular-nums px-1">
                  Prev: {formatCompact(previousSet.weight ?? 0)} x {previousSet.reps}
                  {previousSet.rir !== undefined
                    ? ` · ${effortScale === "rpe" ? `RPE ${previousSet.rpe ?? Math.max(5, Math.min(10, 10 - previousSet.rir))}` : `RIR ${previousSet.rir}`}`
                    : ""}
                </p>
              )
            ) : null}
            {prKind ? (
              <span className="inline-flex items-center gap-1 h-[24px] px-2.5 rounded-full bg-primary-container text-on-primary-container type-key font-semibold shrink-0 whitespace-nowrap">
                <Trophy size={11} strokeWidth={2.2} aria-hidden="true" />
                {prKind === "weight" ? "Weight PR" : "1RM PR"}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }
);

SetRow.displayName = "SetRow";

export default ExerciseItem;
