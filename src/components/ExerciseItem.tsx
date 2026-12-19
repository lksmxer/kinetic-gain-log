import React, { useState, memo, useMemo } from "react";
import type { Exercise, Set as WorkoutSet, WeightUnit } from "@/models/workout";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, Plus, Minus, ChevronDown, ChevronUp, Thermometer } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { cn } from "@/lib/utils";
import { calculateOneRepMax, generateWarmupSets } from "@/utils/workoutCalculations";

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

interface ExerciseItemProps {
  exercise: Exercise;
  unit: WeightUnit;
  warmupRounding?: number;
  exerciseSuggestions?: string[];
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
    onUpdate,
    onDelete,
    onSetCompleted,
  }) => {
    const [expanded, setExpanded] = useState(true);
    const [showWarmupSets, setShowWarmupSets] = useState(false);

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
      const newSet: WorkoutSet = {
        id: uuidv4(),
        reps: previous?.reps ?? 0,
        weight: previous?.weight ?? 0,
        rir: previous?.rir ?? 2,
        rpe: previous?.rpe ?? 8,
        completed: false,
      };
      onUpdate({
        ...exercise,
        sets: [...exercise.sets, newSet],
      });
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
      () => generateWarmupSets(heaviestWeight, warmupRounding),
      [heaviestWeight, warmupRounding]
    );

    return (
      <article className="m3-card p-4 sm:p-6 min-w-0">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <input
              list={datalistId}
              value={exercise.name}
              onChange={handleNameChange}
              placeholder="Exercise name"
              aria-label="Exercise name"
              className="w-full h-[46px] px-4 rounded-[16px] border border-hairline bg-surface-low type-title text-ink placeholder:text-ink-muted focus:border-primary"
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
                <span className="inline-flex items-center h-[24px] px-2.5 rounded-full bg-primary-container text-on-primary-container type-key tabular-nums">
                  e1RM {estimated1RM.toFixed(1)} {unit}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {heaviestWeight > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (!expanded) setExpanded(true);
                  setShowWarmupSets((prev) => !prev);
                }}
                aria-label={showWarmupSets ? "Hide warm-up sets" : "Show warm-up sets"}
                aria-expanded={showWarmupSets}
                className={cn(
                  "h-[40px] w-[40px] rounded-full border inline-flex items-center justify-center transition-colors",
                  showWarmupSets
                    ? "bg-primary text-on-primary border-primary"
                    : "border-hairline bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle"
                )}
              >
                <Thermometer size={16} strokeWidth={1.7} aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? "Collapse exercise" : "Expand exercise"}
              aria-expanded={expanded}
              className="h-[40px] w-[40px] rounded-full border border-hairline bg-surface-low text-ink-inactive hover:text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
            >
              {expanded ? (
                <ChevronUp size={16} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <ChevronDown size={16} strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onDelete(exercise.id)}
              aria-label="Delete exercise"
              className="h-[40px] w-[40px] rounded-full border border-hairline bg-surface-low text-ink-inactive hover:text-danger hover:border-danger inline-flex items-center justify-center transition-colors"
            >
              <Trash2 size={15} strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>

        {expanded ? (
          <div className="mt-4 pt-4 border-t border-hairline space-y-3">
            {showWarmupSets && heaviestWeight > 0 ? (
              <div className="rounded-[20px] border border-hairline bg-surface-low p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="type-mono text-accent-text">
                    Warm-up ramp (step {warmupRounding})
                  </span>
                  <span className="type-key text-ink-muted tabular-nums">
                    Top weight: {heaviestWeight} {unit}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {warmupSets.map((set, index) => (
                    <div
                      key={index}
                      className="rounded-[16px] border border-hairline bg-track px-3 py-2.5"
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
                <div className="hidden md:grid md:grid-cols-[44px_32px_100px_88px_1fr_1fr_36px] gap-3 px-2.5 type-mono text-ink-eyebrow">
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
                className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-button-link inline-flex items-center justify-center gap-2 transition sm:w-auto"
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
                className="w-full sm:w-auto sm:flex-1 h-[44px] shrink-0 px-4 rounded-[16px] border border-hairline bg-surface-low type-body-sm text-ink placeholder:text-ink-muted"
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
          "rounded-[16px] border px-2.5 py-2.5 transition-colors",
          set.completed
            ? "surface-accent-tint text-on-primary-container"
            : "border-hairline bg-surface-low text-ink"
        )}
      >
        <div className="grid grid-cols-[auto_24px_1fr_1fr_auto] md:grid-cols-[44px_32px_100px_88px_1fr_1fr_36px] gap-2 md:gap-3 items-center">
          <div className="flex items-center justify-center min-h-[40px] min-w-[40px]">
            <Checkbox
              checked={set.completed}
              onCheckedChange={handleComplete}
              aria-label={`Mark set ${index + 1} complete`}
              className="h-5 w-5 rounded-[6px] border-key-border data-[state=checked]:bg-primary data-[state=checked]:border-primary data-[state=checked]:text-on-primary"
            />
          </div>

          <span className="type-key text-ink-muted tabular-nums text-center md:text-left">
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
              className="w-full h-[44px] px-2 text-center rounded-[12px] border border-hairline bg-track type-body-sm font-medium text-ink tabular-nums placeholder:text-ink-muted"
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
              className="w-full h-[44px] px-2 text-center rounded-[12px] border border-hairline bg-track type-body-sm font-medium text-ink tabular-nums placeholder:text-ink-muted"
            />
          </div>

          {/* Sliders stay inline on desktop, wrap cleanly to full width below on mobile */}
          <div className="col-span-5 md:col-span-1 flex items-center gap-2.5 pt-1 md:pt-0 px-1 md:px-0 min-w-0">
            <span className="type-mono text-ink-muted w-8 shrink-0 md:hidden">RIR</span>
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

          <div className="col-span-5 md:col-span-1 flex items-center gap-2.5 px-1 md:px-0 min-w-0">
            <span className="type-mono text-ink-muted w-8 shrink-0 md:hidden">RPE</span>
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

          <div className="flex justify-end col-start-5 row-start-1 md:col-start-auto md:row-start-auto">
            <button
              type="button"
              onClick={() => onDelete(set.id)}
              aria-label={`Delete set ${index + 1}`}
              className="h-[38px] w-[38px] rounded-full text-ink-muted hover:text-danger hover:bg-toggle inline-flex items-center justify-center transition-colors"
            >
              <Minus size={14} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);

SetRow.displayName = "SetRow";

export default ExerciseItem;
