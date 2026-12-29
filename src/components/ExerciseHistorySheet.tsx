import React, { useMemo } from "react";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getExerciseRecentHistory } from "@/utils/workoutCalculations";
import type { EffortScale, WeightUnit, Workout } from "@/models/workout";

interface ExerciseHistorySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exerciseName: string;
  workouts: Workout[];
  unit: WeightUnit;
  effortScale: EffortScale;
  excludeWorkoutId?: string;
}

function formatCompact(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export const ExerciseHistorySheet: React.FC<ExerciseHistorySheetProps> = ({
  open,
  onOpenChange,
  exerciseName,
  workouts,
  unit,
  effortScale,
  excludeWorkoutId,
}) => {
  const history = useMemo(
    () =>
      open
        ? getExerciseRecentHistory(workouts, exerciseName, unit, excludeWorkoutId, 5)
        : { sessions: [], bestE1rm: null, e1rmDelta: null },
    [open, workouts, exerciseName, unit, excludeWorkoutId]
  );

  const chronological = useMemo(
    () => [...history.sessions].reverse().filter((s) => s.bestE1rm > 0),
    [history.sessions]
  );
  const maxE1rm = useMemo(
    () => Math.max(...chronological.map((s) => s.bestE1rm), 1),
    [chronological]
  );
  const minE1rm = useMemo(
    () => Math.min(...chronological.map((s) => s.bestE1rm), 0),
    [chronological]
  );

  const delta = history.e1rmDelta;
  const TrendIcon =
    delta !== null && delta > 0 ? TrendingUp : delta !== null && delta < 0 ? TrendingDown : Minus;
  const trendTone =
    delta !== null && delta > 0
      ? "bg-surface-track text-positive"
      : delta !== null && delta < 0
      ? "bg-surface-track text-warning"
      : "bg-surface-track text-ink-soft";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border-0 w-full rounded-t-[28px] rounded-b-none sm:rounded-[28px] top-auto bottom-0 translate-y-0 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 max-w-[520px] max-h-[82dvh] flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 text-ink">
        <DialogHeader className="text-left space-y-1 pr-10">
          <DialogTitle className="type-title text-ink truncate">
            {exerciseName || "Exercise history"}
          </DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted tabular-nums">
            {history.sessions.length > 0
              ? `Last ${history.sessions.length} session${history.sessions.length === 1 ? "" : "s"}${
                  history.bestE1rm !== null
                    ? ` · Best e1RM ${formatCompact(history.bestE1rm)} ${unit}`
                    : ""
                }`
              : "No previous sessions logged yet."}
          </DialogDescription>
        </DialogHeader>

        {chronological.length >= 2 ? (
          <div className="rounded-[20px] bg-track p-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="type-mono text-ink-muted">Estimated 1RM trend</span>
              <span
                className={`inline-flex items-center gap-1 h-[26px] px-2.5 rounded-full type-key tabular-nums ${trendTone}`}
              >
                <TrendIcon size={13} strokeWidth={2.2} aria-hidden="true" />
                {delta !== null
                  ? delta > 0
                    ? `+${formatCompact(delta)} ${unit}`
                    : delta < 0
                    ? `${formatCompact(delta)} ${unit}`
                    : "Steady"
                  : "Steady"}
              </span>
            </div>

            <div className="grid grid-flow-col auto-cols-fr gap-2 items-end h-[88px]">
              {chronological.map((s) => {
                const span = Math.max(maxE1rm - minE1rm, 1);
                const pct =
                  maxE1rm === minE1rm ? 70 : Math.round(32 + ((s.bestE1rm - minE1rm) / span) * 68);
                return (
                  <div
                    key={s.workoutId}
                    className="flex flex-col items-center justify-end gap-1.5 h-full min-w-0"
                  >
                    <span className="type-key text-ink tabular-nums leading-none">
                      {formatCompact(s.bestE1rm)}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center min-h-[24px]">
                      <div
                        className="w-full max-w-[44px] rounded-t-[8px] rounded-b-[4px] bg-primary"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] leading-none text-ink-muted tabular-nums whitespace-nowrap">
                      {s.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
          {history.sessions.map((session) => (
            <div key={session.workoutId} className="rounded-[18px] bg-track px-4 py-3 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="type-subtitle text-ink truncate">{session.workoutName}</p>
                  <p className="type-key text-ink-muted tabular-nums whitespace-nowrap">
                    {session.date}
                  </p>
                </div>
                {session.bestE1rm > 0 ? (
                  <span className="shrink-0 type-key text-accent-text tabular-nums whitespace-nowrap">
                    e1RM {formatCompact(session.bestE1rm)} {unit}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {session.workingSets.map((set, idx) => {
                  const effortLabel =
                    set.rir !== undefined
                      ? effortScale === "rpe"
                        ? `RPE ${set.rpe ?? Math.max(5, Math.min(10, 10 - set.rir))}`
                        : `RIR ${set.rir}`
                      : null;
                  return (
                    <span
                      key={set.id || `${session.workoutId}-${idx}`}
                      className="inline-flex items-center h-[28px] px-2.5 rounded-full bg-surface-low text-ink-soft type-key tabular-nums whitespace-nowrap"
                    >
                      {formatCompact(set.weight ?? 0)} × {set.reps}
                      {effortLabel ? ` · ${effortLabel}` : ""}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
