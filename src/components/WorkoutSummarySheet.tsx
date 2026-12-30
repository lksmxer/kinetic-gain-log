import React from "react";
import { CheckCircle2, Flame, Trophy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { WorkoutSaveSummary } from "@/utils/workoutCalculations";
import type { WeightUnit } from "@/models/workout";

interface WorkoutSummarySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: WorkoutSaveSummary | null;
  unit: WeightUnit;
  onViewProgress: () => void;
}

function formatCompact(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

export const WorkoutSummarySheet: React.FC<WorkoutSummarySheetProps> = ({
  open,
  onOpenChange,
  summary,
  unit,
  onViewProgress,
}) => {
  if (!summary) return null;

  const hasPrs = summary.prsHit.length > 0;
  const deltaLabel =
    summary.volumeDelta === null
      ? null
      : summary.volumeDelta > 0
      ? `+${summary.volumeDelta.toLocaleString()} ${unit}${
          summary.volumeDeltaPct !== null ? ` (+${summary.volumeDeltaPct}%)` : ""
        }`
      : summary.volumeDelta < 0
      ? `${summary.volumeDelta.toLocaleString()} ${unit}${
          summary.volumeDeltaPct !== null ? ` (${summary.volumeDeltaPct}%)` : ""
        }`
      : `Same as last`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        variant="sheet"
        className="max-w-[500px] max-h-[84dvh] flex flex-col gap-4 text-ink"
      >
        <DialogHeader className="text-left space-y-1.5 pr-10">
          <div className="inline-flex items-center gap-2 text-accent-text">
            {hasPrs ? (
              <Trophy size={18} strokeWidth={2} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
            )}
            <span className="type-mono">
              {hasPrs ? "Session saved · New PR" : "Session saved"}
            </span>
          </div>
          <DialogTitle className="type-title text-ink truncate">{summary.workoutName}</DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted tabular-nums">
            {summary.date} · {summary.exerciseCount} exercise
            {summary.exerciseCount === 1 ? "" : "s"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-[18px] bg-track p-3.5 min-w-0">
            <p className="type-key text-ink-muted">Volume</p>
            <p className="type-subtitle text-ink tabular-nums mt-0.5 truncate">
              {summary.totalVolume.toLocaleString()} {unit}
            </p>
            {deltaLabel ? (
              <p
                className={`text-[11px] font-medium tabular-nums mt-1 leading-tight ${
                  summary.volumeDelta !== null && summary.volumeDelta > 0
                    ? "text-positive"
                    : "text-ink-muted"
                }`}
              >
                {deltaLabel}
              </p>
            ) : null}
          </div>

          <div className="rounded-[18px] bg-track p-3.5 min-w-0">
            <p className="type-key text-ink-muted">Sets done</p>
            <p className="type-subtitle text-ink tabular-nums mt-0.5">
              {summary.completedWorkingSets}
            </p>
            <p className="text-[11px] text-ink-muted mt-1 leading-tight">working</p>
          </div>

          <div className="rounded-[18px] bg-track p-3.5 min-w-0">
            <p className="type-key text-ink-muted inline-flex items-center gap-1">
              <Flame size={12} className="text-accent-text" aria-hidden="true" />
              Streak
            </p>
            <p className="type-subtitle text-ink tabular-nums mt-0.5">
              {summary.streakDays} day{summary.streakDays === 1 ? "" : "s"}
            </p>
            <p className="text-[11px] text-ink-muted mt-1 leading-tight">local dates</p>
          </div>
        </div>

        {hasPrs ? (
          <div className="rounded-[20px] bg-primary-container text-on-primary-container p-4 space-y-2.5 overflow-y-auto max-h-[240px]">
            <p className="type-mono opacity-90">
              Personal records ({summary.prsHit.length})
            </p>
            <div className="space-y-2">
              {summary.prsHit.map((hit) => (
                <div
                  key={hit.exerciseName}
                  className="flex items-center justify-between gap-3 rounded-[14px] bg-surface-low text-ink px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="type-tab font-semibold truncate">{hit.exerciseName}</p>
                    <p className="type-key text-ink-muted tabular-nums">
                      {hit.setLabel} {unit} · prev {formatCompact(hit.previousBest)} {unit}
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 h-[24px] px-2.5 rounded-full bg-primary text-on-primary type-key font-semibold whitespace-nowrap">
                    <Trophy size={11} aria-hidden="true" />
                    {hit.kind === "weight" ? "Weight PR" : "1RM PR"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-1 min-w-[120px] h-[44px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition-colors"
          >
            Done
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onViewProgress();
            }}
            className="flex-1 min-w-[140px] h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-button-link hover:brightness-110 active:brightness-95 transition-colors"
          >
            View progress
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
