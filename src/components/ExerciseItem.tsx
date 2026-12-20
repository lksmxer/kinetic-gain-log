import React, { useEffect, useMemo, useState, memo } from "react";
import type {
  Exercise,
  ExerciseTarget,
  Set as WorkoutSet,
  WeightUnit,
} from "@/models/workout";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Equal,
  Minus,
  Plus,
  SlidersHorizontal,
  Thermometer,
  Trash2,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { cn } from "@/lib/utils";
import { calculateOneRepMax, generateWarmupSets } from "@/utils/workoutCalculations";
import type { NextWeightRecommendation, ProgressionAction } from "@/utils/progressionEngine";

const STANDARD_EXERCISES = [
  "Back Squat",
  "Front Squat",
  "Bench Press",
  "Incline Barbell Press",
  "Incline Dumbbell Press",
  "Overhead Press",
  "Deadlift",
  "Romanian Deadlift",
  "Barbell Row",
  "Pendlay Row",
  "Weighted Pull-Up",
  "Pull-Up",
  "Lat Pulldown",
  "Dumbbell Lateral Raise",
  "Dip",
  "Bulgarian Split Squat",
  "Leg Press",
  "Hip Thrust",
  "Barbell Curl",
  "Triceps Pushdown",
];

function getActionMeta(action: ProgressionAction, deltaWeight: number, unit: WeightUnit) {
  switch (action) {
    case "increase":
      return {
        label: `+${deltaWeight} ${unit} Increase`,
        colorClass: "text-positive border-positive",
        Icon: ArrowUpRight,
      };
    case "deload":
      return {
        label: `${deltaWeight} ${unit} Deload`,
        colorClass: "text-warning border-warning",
        Icon: ArrowDownRight,
      };
    case "custom":
      return {
        label: "Pinned target",
        colorClass: "text-accent-text border-primary",
        Icon: SlidersHorizontal,
      };
    case "hold":
      return {
        label: "Hold and add reps",
        colorClass: "text-ink-soft border-key-border",
        Icon: Equal,
      };
    default:
      return {
        label: "Needs 1 session",
        colorClass: "text-ink-muted border-hairline",
        Icon: Equal,
      };
  }
}

interface ExerciseItemProps {
  exercise: Exercise;
  unit: WeightUnit;
  warmupRounding?: number;
  exerciseSuggestions?: string[];
  recommendation?: NextWeightRecommendation | null;
  nextSessionPreview?: NextWeightRecommendation | null;
  savedTarget?: ExerciseTarget;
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
    warmupRounding = 5,
    exerciseSuggestions = [],
    recommendation = null,
    nextSessionPreview = null,
    savedTarget,
    onSaveTarget,
    onResetTarget,
    onUpdate,
    onDelete,
    onSetCompleted,
  }) => {
    const [expanded, setExpanded] = useState(true);
    const [showWarmupSets, setShowWarmupSets] = useState(false);
    const [showRuleEditor, setShowRuleEditor] = useState(false);

    const [stepDraft, setStepDraft] = useState<string>(
      String(savedTarget?.increment ?? recommendation?.increment ?? (unit === "lb" ? 5 : 2.5))
    );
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

    useEffect(() => {
      if (!showRuleEditor) {
        setStepDraft(
          String(savedTarget?.increment ?? recommendation?.increment ?? (unit === "lb" ? 5 : 2.5))
        );
        setMinRepsDraft(String(savedTarget?.repRangeMin ?? recommendation?.targetRepsMin ?? 5));
        setMaxRepsDraft(String(savedTarget?.repRangeMax ?? recommendation?.targetRepsMax ?? 8));
        setTargetRirDraft(String(savedTarget?.targetRir ?? recommendation?.targetRir ?? 2));
        setManualWeightDraft(
          savedTarget?.manualTargetWeight ? String(savedTarget.manualTargetWeight) : ""
        );
      }
    }, [showRuleEditor, savedTarget, recommendation, unit]);

    const datalistId = `exercise-options-${exercise.id}`;

    const suggestions = useMemo(() => {
      const merged = new Map<string, string>();
      for (const name of [...STANDARD_EXERCISES, ...exerciseSuggestions]) {
        const trimmed = name.trim();
        if (trimmed) merged.set(trimmed.toLowerCase(), trimmed);
      }
      return Array.from(merged.values()).sort((a, b) => a.localeCompare(b));
    }, [exerciseSuggestions]);

    const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate({ ...exercise, name: e.target.value });
    };

    const handleNotesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate({ ...exercise, notes: e.target.value });
    };

    const addSet = () => {
      const previous = exercise.sets[exercise.sets.length - 1];
      const defaultWeight =
        previous?.weight && previous.weight > 0
          ? previous.weight
          : recommendation?.recommendedWeight ?? 0;
      const defaultReps =
        previous?.reps && previous.reps > 0
          ? previous.reps
          : recommendation?.suggestedReps ?? 0;
      const defaultRir = previous?.rir ?? recommendation?.targetRir ?? 2;
      const defaultRpe = previous?.rpe ?? Math.max(5, Math.min(10, 10 - defaultRir));

      const newSet: WorkoutSet = {
        id: uuidv4(),
        reps: defaultReps,
        weight: defaultWeight,
        rir: defaultRir,
        rpe: defaultRpe,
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

      if (exercise.sets.length === 0) {
        onUpdate({
          ...exercise,
          sets: [
            {
              id: uuidv4(),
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

      const hasUncompleted = exercise.sets.some((s) => !s.completed);
      if (!hasUncompleted) {
        onUpdate({
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              id: uuidv4(),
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
          s.completed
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

      const increment = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : unit === "lb" ? 5 : 2.5;
      const repRangeMin = Number.isFinite(parsedMin) && parsedMin >= 1 ? Math.min(50, parsedMin) : 5;
      const repRangeMax =
        Number.isFinite(parsedMax) && parsedMax >= repRangeMin
          ? Math.min(50, parsedMax)
          : Math.max(repRangeMin, 8);
      const targetRir = Number.isFinite(parsedRir) ? Math.max(0, Math.min(5, parsedRir)) : 2;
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
      });
      setShowRuleEditor(false);
    };

    const updateSet = (updatedSet: WorkoutSet) => {
      onUpdate({
        ...exercise,
        sets: exercise.sets.map((s) => (s.id === updatedSet.id ? updatedSet : s)),
      });
    };

    const deleteSet = (setId: string) => {
      onUpdate({
        ...exercise,
        sets: exercise.sets.filter((s) => s.id !== setId),
      });
    };

    const heaviestWeight = useMemo(() => {
      let max = 0;
      for (const s of exercise.sets) {
        if (s.weight && s.weight > max) max = s.weight;
      }
      return max;
    }, [exercise.sets]);

    const warmupBaseWeight =
      heaviestWeight > 0 ? heaviestWeight : recommendation?.recommendedWeight ?? 0;

    const exerciseVolume = useMemo(() => {
      let vol = 0;
      for (const s of exercise.sets) {
        if (s.weight && s.reps && s.weight > 0 && s.reps > 0) {
          vol += s.weight * s.reps;
        }
      }
      return Math.round(vol * 10) / 10;
    }, [exercise.sets]);

    const estimated1RM = useMemo(() => calculateOneRepMax(exercise), [exercise]);
    const completedCount = useMemo(
      () => exercise.sets.filter((s) => s.completed).length,
      [exercise.sets]
    );
    const warmupSets = useMemo(
      () => generateWarmupSets(warmupBaseWeight, warmupRounding),
      [warmupBaseWeight, warmupRounding]
    );

    const actionMeta = recommendation
      ? getActionMeta(recommendation.action, recommendation.deltaWeight, unit)
      : null;
    const stepChoices = unit === "lb" ? [2.5, 5, 10] : [1.25, 2.5, 5];

    return (
      <article className="m3-card p-4 sm:p-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <input
              list={datalistId}
              value={exercise.name}
              onChange={handleNameChange}
              placeholder="Exercise name"
              aria-label="Exercise name"
              className="w-full h-[46px] px-4 rounded-[14px] border border-key-border bg-surface-low type-title text-ink placeholder:text-ink-muted focus:border-primary"
            />
            <datalist id={datalistId}>
              {suggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5 px-0.5">
              <span className="type-mono text-ink-eyebrow tabular-nums">
                {completedCount}/{exercise.sets.length} sets
              </span>
              {exerciseVolume > 0 ? (
                <span className="type-mono text-ink-muted tabular-nums">
                  {exerciseVolume.toLocaleString()} {unit} vol
                </span>
              ) : null}
              {estimated1RM ? (
                <span className="inline-flex items-center h-[24px] px-2.5 rounded-[10px] bg-primary-container text-on-primary-container type-key tabular-nums">
                  e1RM {estimated1RM.toFixed(1)} {unit}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
            {warmupBaseWeight > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (!expanded) setExpanded(true);
                  setShowWarmupSets((prev) => !prev);
                }}
                aria-label={showWarmupSets ? "Hide warm-up sets" : "Show warm-up sets"}
                aria-expanded={showWarmupSets}
                className={cn(
                  "h-[44px] w-[44px] rounded-full border inline-flex items-center justify-center transition-colors active:brightness-95",
                  showWarmupSets
                    ? "bg-primary text-on-primary border-primary"
                    : "border-key-border bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                )}
              >
                <Thermometer size={17} strokeWidth={1.7} aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? "Collapse exercise" : "Expand exercise"}
              aria-expanded={expanded}
              className="h-[44px] w-[44px] rounded-full border border-key-border bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle active:brightness-95 inline-flex items-center justify-center transition-colors"
            >
              {expanded ? (
                <ChevronUp size={17} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <ChevronDown size={17} strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onDelete(exercise.id)}
              aria-label="Delete exercise"
              className="h-[44px] w-[44px] rounded-full border border-key-border bg-surface-low text-ink-inactive hover:text-danger hover:border-danger active:brightness-95 inline-flex items-center justify-center transition-colors"
            >
              <Trash2 size={16} strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>

        {expanded ? (
          <div className="mt-4 pt-4 border-t border-hairline space-y-3">
            {/* Next-Workout Weight Target Strip */}
            {exercise.name.trim() && recommendation && actionMeta ? (
              <div className="rounded-[16px] border border-hairline bg-surface-low p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 h-[26px] px-2.5 rounded-[10px] border bg-track type-key tabular-nums",
                          actionMeta.colorClass
                        )}
                      >
                        <actionMeta.Icon size={13} strokeWidth={2} aria-hidden="true" />
                        {actionMeta.label}
                      </span>
                      {recommendation.recommendedWeight !== null ? (
                        <span className="type-subtitle text-ink tabular-nums">
                          Target: {recommendation.recommendedWeight} {unit} x{" "}
                          {recommendation.suggestedReps} reps
                        </span>
                      ) : (
                        <span className="type-body-sm font-medium text-ink">
                          Target pending first logged session
                        </span>
                      )}
                    </div>
                    {recommendation.lastSetsSummary ? (
                      <p className="type-key text-ink-muted tabular-nums">
                        Last ({recommendation.lastDate}): {recommendation.lastSetsSummary}
                        {recommendation.lastAvgRir !== null
                          ? ` · avg RIR ${recommendation.lastAvgRir}`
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
                        className="h-[44px] px-4 rounded-full bg-primary text-on-primary type-tab hover:brightness-110 active:brightness-95 transition whitespace-nowrap"
                      >
                        Use target
                      </button>
                    ) : null}
                    {onSaveTarget ? (
                      <button
                        type="button"
                        onClick={() => setShowRuleEditor((prev) => !prev)}
                        aria-expanded={showRuleEditor}
                        className={cn(
                          "h-[44px] px-4 rounded-full border type-tab inline-flex items-center gap-1.5 transition whitespace-nowrap active:brightness-95",
                          showRuleEditor
                            ? "bg-primary-container text-on-primary-container border-primary"
                            : "bg-track border-key-border text-ink-soft hover:text-ink hover:bg-toggle"
                        )}
                      >
                        <SlidersHorizontal size={14} aria-hidden="true" />
                        Rule
                      </button>
                    ) : null}
                  </div>
                </div>

                {showRuleEditor && onSaveTarget ? (
                  <form
                    onSubmit={handleSaveRule}
                    className="pt-3 border-t border-hairline space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="type-mono text-ink-eyebrow mr-1">Step ({unit})</span>
                      {stepChoices.map((stepVal) => (
                        <button
                          key={stepVal}
                          type="button"
                          onClick={() => setStepDraft(String(stepVal))}
                          className={cn(
                            "h-[44px] px-3.5 rounded-full border type-key tabular-nums transition active:brightness-95",
                            Number(stepDraft) === stepVal
                              ? "bg-primary text-on-primary border-primary"
                              : "bg-track border-key-border text-ink-inactive hover:text-ink"
                          )}
                        >
                          {stepVal}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <label className="space-y-1">
                        <span className="type-key text-ink-muted block">Min reps</span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={minRepsDraft}
                          onChange={(e) => setMinRepsDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="type-key text-ink-muted block">Max reps</span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={maxRepsDraft}
                          onChange={(e) => setMaxRepsDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="type-key text-ink-muted block">Target RIR</span>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={5}
                          value={targetRirDraft}
                          onChange={(e) => setTargetRirDraft(e.target.value)}
                          className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="type-key text-ink-muted block">Pin weight ({unit})</span>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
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
                        className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-tab hover:brightness-110 active:brightness-95 transition"
                      >
                        Save rule
                      </button>
                      {savedTarget && onResetTarget ? (
                        <button
                          type="button"
                          onClick={() => {
                            onResetTarget(exercise.name.trim());
                            setShowRuleEditor(false);
                          }}
                          className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 active:brightness-95 transition"
                        >
                          Reset to defaults
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setShowRuleEditor(false)}
                        className="h-[44px] px-4 rounded-full border border-key-border bg-track text-ink-soft hover:text-ink type-tab transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : null}

                {nextSessionPreview && nextSessionPreview.recommendedWeight !== null ? (
                  <p className="type-key text-accent-text tabular-nums pt-2 border-t border-hairline">
                    Next session preview: {nextSessionPreview.recommendedWeight} {unit} x{" "}
                    {nextSessionPreview.suggestedReps} reps (
                    {nextSessionPreview.deltaWeight > 0
                      ? `+${nextSessionPreview.deltaWeight}`
                      : nextSessionPreview.deltaWeight}{" "}
                    {unit})
                  </p>
                ) : null}
              </div>
            ) : null}

            {showWarmupSets && warmupBaseWeight > 0 ? (
              <div className="rounded-[16px] border border-hairline bg-surface-low p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="type-mono text-accent-text">
                    Warm-up ramp (step {warmupRounding})
                  </span>
                  <span className="type-key text-ink-muted tabular-nums">
                    {heaviestWeight > 0 ? "Top weight" : "Target weight"}: {warmupBaseWeight}{" "}
                    {unit}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {warmupSets.map((set, index) => (
                    <div
                      key={index}
                      className="rounded-[14px] border border-hairline bg-track px-3 py-2.5"
                    >
                      <p className="type-mono text-ink-muted">
                        Set {index + 1} · {[40, 60, 80, 90][index]}%
                      </p>
                      <p className="type-subtitle text-ink tabular-nums mt-0.5">
                        {set.weight} {unit}
                      </p>
                      <p className="type-key text-ink-subtle tabular-nums">{set.reps} reps</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {exercise.sets.length > 0 ? (
              <div className="space-y-2">
                <div className="hidden lg:grid lg:grid-cols-[44px_28px_100px_88px_1fr_1fr_44px] gap-3 px-2.5 type-mono text-ink-eyebrow">
                  <div className="text-center">Done</div>
                  <div>#</div>
                  <div>Weight ({unit})</div>
                  <div>Reps</div>
                  <div>RIR</div>
                  <div>RPE</div>
                  <div />
                </div>

                {exercise.sets.map((set, index) => (
                  <SetRow
                    key={set.id}
                    set={set}
                    index={index}
                    unit={unit}
                    onChange={updateSet}
                    onDelete={deleteSet}
                    onCompleted={onSetCompleted}
                  />
                ))}
              </div>
            ) : (
              <p className="type-body-sm text-ink-muted text-center py-4">
                No sets logged yet. Add a set to start tracking.
              </p>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={addSet}
                className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-button-link inline-flex items-center justify-center gap-2 transition sm:w-auto"
              >
                <Plus size={15} strokeWidth={1.8} aria-hidden="true" />
                Add Set
              </button>

              <input
                type="text"
                value={exercise.notes ?? ""}
                onChange={handleNotesChange}
                placeholder="Exercise note (optional)"
                aria-label="Exercise note"
                className="w-full sm:w-auto sm:flex-1 h-[44px] shrink-0 px-4 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink placeholder:text-ink-muted focus:border-primary"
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
  unit: WeightUnit;
  onChange: (set: WorkoutSet) => void;
  onDelete: (id: string) => void;
  onCompleted?: () => void;
}

const SetRow: React.FC<SetRowProps> = memo(
  ({ set, index, unit, onChange, onDelete, onCompleted }) => {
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

    const handleRirChange = (values: number[]) => {
      const rir = values[0];
      const rpe = Math.max(5, Math.min(10, 10 - rir));
      onChange({ ...set, rir, rpe });
    };

    const handleRpeChange = (values: number[]) => {
      const rpe = values[0];
      const rir = Math.max(0, Math.min(5, 10 - rpe));
      onChange({ ...set, rpe, rir });
    };

    const handleComplete = () => {
      const nextCompleted = !set.completed;
      onChange({ ...set, completed: nextCompleted });
      if (nextCompleted) {
        onCompleted?.();
      }
    };

    const rirVal = set.rir ?? 2;
    const rpeVal = set.rpe ?? 8;

    return (
      <div
        className={cn(
          "rounded-[14px] border px-2.5 py-2.5 transition-colors",
          set.completed
            ? "surface-accent-tint text-on-primary-container"
            : "border-hairline bg-surface-low text-ink"
        )}
      >
        {/* 3-state reflow: stacked sliders on phone, 2-col sliders on tablet, full inline row on desktop */}
        <div className="grid grid-cols-[44px_24px_1fr_1fr_44px] lg:grid-cols-[44px_28px_100px_88px_1fr_1fr_44px] gap-2 lg:gap-3 items-center">
          <div className="flex items-center justify-center min-h-[44px] min-w-[44px]">
            <Checkbox
              checked={set.completed}
              onCheckedChange={handleComplete}
              aria-label={`Mark set ${index + 1} complete`}
              className="h-5 w-5 rounded-[6px] border-key-border data-[state=checked]:bg-primary data-[state=checked]:border-primary data-[state=checked]:text-on-primary"
            />
          </div>

          <span className="type-key text-ink-muted tabular-nums text-center lg:text-left">
            {index + 1}
          </span>

          <div className="min-w-0">
            <input
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              value={set.weight || ""}
              onChange={(e) => handleNumberChange(e, "weight")}
              placeholder={unit}
              aria-label={`Weight for set ${index + 1}`}
              className="w-full h-[44px] px-2 text-center rounded-[12px] border border-key-border bg-track type-body-sm font-medium text-ink tabular-nums placeholder:text-ink-muted focus:border-primary"
            />
          </div>

          <div className="min-w-0">
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={set.reps || ""}
              onChange={(e) => handleNumberChange(e, "reps")}
              placeholder="#"
              aria-label={`Reps for set ${index + 1}`}
              className="w-full h-[44px] px-2 text-center rounded-[12px] border border-key-border bg-track type-body-sm font-medium text-ink tabular-nums placeholder:text-ink-muted focus:border-primary"
            />
          </div>

          <div className="col-span-5 sm:col-span-2 lg:col-span-1 flex items-center gap-2.5 pt-1 lg:pt-0 px-1 lg:px-0 min-w-0">
            <span className="type-mono text-ink-muted w-8 shrink-0 lg:hidden">RIR</span>
            <Slider
              value={[rirVal]}
              min={0}
              max={5}
              step={0.5}
              onValueChange={handleRirChange}
              aria-label={`RIR for set ${index + 1}`}
              className="flex-1 min-w-[60px]"
            />
            <span className="type-key text-accent-text tabular-nums w-7 text-right shrink-0">
              {rirVal}
            </span>
          </div>

          <div className="col-span-5 sm:col-span-3 lg:col-span-1 flex items-center gap-2.5 px-1 lg:px-0 min-w-0">
            <span className="type-mono text-ink-muted w-8 shrink-0 lg:hidden">RPE</span>
            <Slider
              value={[rpeVal]}
              min={5}
              max={10}
              step={0.5}
              onValueChange={handleRpeChange}
              aria-label={`RPE for set ${index + 1}`}
              className="flex-1 min-w-[60px]"
            />
            <span className="type-key text-accent-text tabular-nums w-7 text-right shrink-0">
              {rpeVal}
            </span>
          </div>

          <div className="flex justify-end col-start-5 row-start-1 lg:col-start-auto lg:row-start-auto">
            <button
              type="button"
              onClick={() => onDelete(set.id)}
              aria-label={`Delete set ${index + 1}`}
              className="h-[44px] w-[44px] rounded-full text-ink-muted hover:text-danger hover:bg-toggle active:brightness-95 inline-flex items-center justify-center transition-colors"
            >
              <Minus size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

SetRow.displayName = "SetRow";

export default ExerciseItem;
