import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Download, FolderOpen, Plus, Search, Trash2 } from "lucide-react";
import { useWorkoutStore } from "@/lib/store";
import {
  calculateStreak,
  calculateWorkoutSummary,
  getLast7DaysActivity,
} from "@/utils/workoutCalculations";
import { downloadWorkout } from "@/utils/fileUtils";
import { useToast } from "@/hooks/use-toast";
import { SectionHeader } from "@/components/SectionHeader";

export default function HistoryPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    workouts,
    settings,
    loadWorkoutIntoDraft,
    repeatWorkout,
    deleteWorkout,
  } = useWorkoutStore();

  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const streak = useMemo(() => calculateStreak(workouts), [workouts]);
  const last7 = useMemo(() => getLast7DaysActivity(workouts), [workouts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return workouts;
    return workouts.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.date.includes(q) ||
        w.exercises.some((e) => e.name.toLowerCase().includes(q))
    );
  }, [workouts, query]);

  const handleOpen = (id: string) => {
    const found = workouts.find((w) => w.id === id);
    if (!found) return;
    loadWorkoutIntoDraft(found);
    navigate("/log");
  };

  const handleRepeat = (id: string) => {
    const found = workouts.find((w) => w.id === id);
    if (!found) return;
    repeatWorkout(found);
    toast({
      title: "Template loaded",
      description: `Ready to repeat ${found.name}.`,
    });
    navigate("/log");
  };

  const handleDelete = (id: string, name: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    deleteWorkout(id);
    setConfirmDeleteId(null);
    toast({
      title: "Workout deleted",
      description: `${name} removed from history.`,
    });
  };

  return (
    <div className="max-w-[1069px] mx-auto px-4 sm:px-8 pt-8 sm:pt-14 pb-[110px] md:pb-20">
      <SectionHeader
        eyebrow="History"
        title="Every session logged."
        intro="Search, reopen, repeat, or export past training blocks."
      />

      {/* Streak + 7-day Calendar (grid-cols-7 prevents clipping on narrow phones) */}
      <div className="mt-10 rounded-md border border-hairline bg-canvas p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <p className="type-mono text-ink-eyebrow">Training streak</p>
          <p className="type-heading-md text-ink tabular-nums mt-1">
            {streak} day{streak === 1 ? "" : "s"}
          </p>
          <p className="type-body-sm text-ink-muted mt-0.5 tabular-nums">
            {workouts.length} total session{workouts.length === 1 ? "" : "s"} recorded
          </p>
        </div>

        <div className="grid grid-cols-7 gap-1.5 w-full sm:w-auto sm:flex sm:items-center sm:gap-2">
          {last7.map((day) => (
            <div key={day.date} className="flex flex-col items-center gap-1.5 min-w-0">
              <span
                title={`${day.date}: ${day.count} session${day.count === 1 ? "" : "s"}`}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center type-tab transition-colors ${
                  day.done
                    ? "bg-primary text-on-primary"
                    : "bg-track border border-hairline text-ink-inactive"
                }`}
              >
                {day.label}
              </span>
              <span className="type-key text-ink-muted tabular-nums">{day.dayNum}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by workout, date, or exercise..."
            aria-label="Search workouts"
            className="w-full h-[46px] pl-10 pr-4 rounded-md border border-hairline bg-track type-body-sm text-ink placeholder:text-ink-muted"
          />
        </div>
        <button
          type="button"
          onClick={() => navigate("/log")}
          className="h-[46px] px-5 rounded-full bg-primary text-on-primary type-button inline-flex items-center justify-center gap-2 hover:brightness-95 transition shrink-0"
        >
          <Plus size={16} strokeWidth={1.7} aria-hidden="true" />
          Log session
        </button>
      </div>

      {/* Session List */}
      <div className="mt-6 space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-md border border-hairline bg-track px-6 py-12 text-center">
            <p className="type-body text-ink-muted">
              {workouts.length === 0
                ? "No saved workouts yet. Save a session from the Log tab to start your history."
                : "No workouts match your search."}
            </p>
          </div>
        ) : (
          filtered.map((workout) => {
            const summary = calculateWorkoutSummary(workout);
            const unit = workout.unit ?? settings.unit;
            const isConfirming = confirmDeleteId === workout.id;

            return (
              <article
                key={workout.id}
                className="rounded-md border border-hairline bg-canvas p-5 hover:border-key-border transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="type-mono text-ink-eyebrow tabular-nums">{workout.date}</span>
                      <span className="type-mono text-ink-muted tabular-nums">
                        {summary.exerciseCount} exercises · {summary.totalSets} sets
                      </span>
                      {summary.totalVolume > 0 ? (
                        <span className="type-mono text-primary tabular-nums">
                          {summary.totalVolume.toLocaleString()} {unit}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="type-title text-ink mt-1 truncate">{workout.name}</h2>
                    {workout.exercises.length > 0 ? (
                      <p className="type-body-sm text-ink-muted mt-1 truncate">
                        {workout.exercises
                          .map((e) => e.name.trim() || "Unnamed")
                          .slice(0, 5)
                          .join(" · ")}
                        {workout.exercises.length > 5
                          ? ` +${workout.exercises.length - 5} more`
                          : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpen(workout.id)}
                      className="h-[42px] sm:h-[38px] px-4 rounded-full border border-hairline bg-track hover:border-ink type-tab text-ink inline-flex items-center gap-1.5 transition-colors"
                    >
                      <FolderOpen size={14} strokeWidth={1.6} aria-hidden="true" />
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRepeat(workout.id)}
                      className="h-[42px] sm:h-[38px] px-4 rounded-full border border-hairline bg-track hover:border-ink type-tab text-ink-inactive hover:text-ink inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Copy size={14} strokeWidth={1.6} aria-hidden="true" />
                      Repeat
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadWorkout(workout)}
                      aria-label={`Export ${workout.name}`}
                      className="h-[42px] w-[42px] sm:h-[38px] sm:w-[38px] rounded-full border border-hairline bg-track hover:border-ink text-ink-inactive hover:text-ink inline-flex items-center justify-center transition-colors"
                    >
                      <Download size={14} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(workout.id, workout.name)}
                      aria-label={isConfirming ? `Confirm delete ${workout.name}` : `Delete ${workout.name}`}
                      className={`h-[42px] sm:h-[38px] px-3.5 rounded-full border type-tab inline-flex items-center gap-1.5 transition-colors ${
                        isConfirming
                          ? "bg-primary text-on-primary border-primary"
                          : "border-hairline bg-track text-ink-inactive hover:text-danger hover:border-danger"
                      }`}
                    >
                      <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
                      {isConfirming ? "Confirm" : null}
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
