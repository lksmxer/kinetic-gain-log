import React, { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Cloud,
  Copy,
  Download,
  Dumbbell,
  FilePlus2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Timer as TimerIcon,
  Upload,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import type { Exercise } from "@/models/workout";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { formatTimerSeconds, useRestTimer } from "@/hooks/use-rest-timer";
import {
  calculateWorkoutSummary,
  getUniqueExerciseNames,
} from "@/utils/workoutCalculations";
import { downloadWorkout } from "@/utils/fileUtils";
import { useToast } from "@/hooks/use-toast";
import ExerciseItem from "@/components/ExerciseItem";
import ImportDialog from "@/components/ImportDialog";
import { DriveBrowserDialog } from "@/components/DriveBrowserDialog";
import { MetricCard } from "@/components/MetricCard";
import { BottomActionBar } from "@/components/BottomActionBar";

export default function LogPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    workouts,
    activeDraft,
    settings,
    setActiveDraft,
    saveActiveWorkout,
    startNewWorkout,
    repeatLastWorkout,
    importSingleWorkout,
    applyVaultImport,
    loadDemoData,
  } = useWorkoutStore();
  const { status: driveStatus, saveWorkoutToDrive, syncNow } = useDriveSync();
  const { isRunning: timerRunning, secondsLeft, startDefault } = useRestTimer();

  const [importOpen, setImportOpen] = useState(false);
  const [driveBrowserOpen, setDriveBrowserOpen] = useState(false);

  const unit = activeDraft.unit ?? settings.unit;
  const warmupRounding = settings.warmupRounding ?? 5;
  const summary = useMemo(() => calculateWorkoutSummary(activeDraft), [activeDraft]);
  const exerciseSuggestions = useMemo(() => getUniqueExerciseNames(workouts), [workouts]);

  const addExercise = useCallback(() => {
    const newExercise: Exercise = {
      id: uuidv4(),
      name: "",
      sets: [],
      notes: "",
    };
    setActiveDraft((prev) => ({
      ...prev,
      exercises: [...prev.exercises, newExercise],
    }));
  }, [setActiveDraft]);

  const updateExercise = useCallback(
    (updated: Exercise) => {
      setActiveDraft((prev) => {
        const idx = prev.exercises.findIndex((e) => e.id === updated.id);
        if (idx === -1) return prev;
        return {
          ...prev,
          exercises: [
            ...prev.exercises.slice(0, idx),
            updated,
            ...prev.exercises.slice(idx + 1),
          ],
        };
      });
    },
    [setActiveDraft]
  );

  const deleteExercise = useCallback(
    (exerciseId: string) => {
      setActiveDraft((prev) => ({
        ...prev,
        exercises: prev.exercises.filter((e) => e.id !== exerciseId),
      }));
    },
    [setActiveDraft]
  );

  const handleSetCompleted = useCallback(() => {
    if (settings.autoStartTimer) {
      startDefault();
    }
  }, [settings.autoStartTimer, startDefault]);

  const handleSave = () => {
    const saved = saveActiveWorkout();
    toast({
      title: "Workout saved",
      description: `${saved.name} saved to your local log.`,
    });
  };

  const handleExport = () => {
    downloadWorkout(activeDraft);
    toast({
      title: "Workout exported",
      description: "Downloaded as a portable JSON text file.",
    });
  };

  const handleRepeatLast = () => {
    const repeated = repeatLastWorkout();
    if (repeated) {
      toast({
        title: "Repeated last workout",
        description: `Loaded template from ${repeated.name}.`,
      });
    }
  };

  const handleNewSession = () => {
    startNewWorkout();
    toast({
      title: "Started new workout",
      description: "Blank session ready.",
    });
  };

  const handleDriveSave = async () => {
    await saveWorkoutToDrive(activeDraft);
  };

  const handleLoadDemo = () => {
    loadDemoData();
    toast({
      title: "Demo workouts loaded",
      description: "6 sample sessions added so you can explore charts and PRs.",
    });
  };

  const actionChip =
    "min-h-[42px] sm:h-[38px] px-3.5 rounded-xl border border-hairline bg-track hover:bg-toggle hover:border-key-border type-tab text-ink-soft hover:text-ink inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40";

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-[180px] md:pb-[136px]">
      {/* Session Header */}
      <div className="flex flex-col gap-5 pb-6 border-b border-hairline">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="type-mono text-accent-text mb-2 flex items-center gap-2">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
              Active session
            </p>
            <input
              type="text"
              value={activeDraft.name}
              onChange={(e) => setActiveDraft((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Workout name"
              aria-label="Workout name"
              className="w-full min-h-[44px] type-heading-lg text-ink bg-transparent border-none p-0 focus:outline-none placeholder:text-ink-muted"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="date"
              value={activeDraft.date}
              onChange={(e) => setActiveDraft((prev) => ({ ...prev, date: e.target.value }))}
              aria-label="Workout date"
              className="h-[44px] px-3.5 rounded-xl border border-hairline bg-track type-body-sm text-ink tabular-nums"
            />
          </div>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleNewSession} className={actionChip}>
            <FilePlus2 size={14} strokeWidth={1.7} aria-hidden="true" />
            New
          </button>

          {workouts.length > 0 ? (
            <button type="button" onClick={handleRepeatLast} className={actionChip}>
              <Copy size={14} strokeWidth={1.7} aria-hidden="true" />
              Repeat last
            </button>
          ) : null}

          <button type="button" onClick={() => setImportOpen(true)} className={actionChip}>
            <Upload size={14} strokeWidth={1.7} aria-hidden="true" />
            Import
          </button>

          <button type="button" onClick={handleExport} className={actionChip}>
            <Download size={14} strokeWidth={1.7} aria-hidden="true" />
            Export
          </button>

          {driveStatus === "connected" || driveStatus === "syncing" ? (
            <>
              <button
                type="button"
                onClick={handleDriveSave}
                disabled={driveStatus === "syncing"}
                className={actionChip}
              >
                <Cloud size={14} strokeWidth={1.7} className="text-accent-text" aria-hidden="true" />
                Save to Drive
              </button>
              <button
                type="button"
                onClick={() => setDriveBrowserOpen(true)}
                className={actionChip}
              >
                Browse Drive
              </button>
              <button
                type="button"
                onClick={() => syncNow(false)}
                disabled={driveStatus === "syncing"}
                className={actionChip}
              >
                <RefreshCw
                  size={14}
                  strokeWidth={1.7}
                  className={driveStatus === "syncing" ? "animate-spin" : ""}
                  aria-hidden="true"
                />
                Sync
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/settings")}
              className={actionChip}
            >
              <Cloud size={14} strokeWidth={1.7} className="text-accent-text" aria-hidden="true" />
              Drive sync (optional)
            </button>
          )}
        </div>
      </div>

      {/* Live Metric Cards */}
      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard label="Exercises" value={summary.exerciseCount} decimals={0} />
        <MetricCard
          label="Sets done"
          value={`${summary.completedSets}/${summary.totalSets}`}
          sub={`${summary.totalReps} total reps`}
        />
        <MetricCard
          label="Session volume"
          value={summary.totalVolume}
          decimals={0}
          unit={unit}
        />
        <MetricCard
          label="Top est. 1RM"
          value={summary.topOneRepMax ?? 0}
          decimals={1}
          unit={unit}
          tone={summary.topOneRepMax ? "accent" : "default"}
          sub={summary.topOneRepMaxExercise ?? "Add weight & reps"}
        />
      </div>

      {/* Exercises List */}
      <section className="mt-7 space-y-4" aria-label="Workout exercises">
        {activeDraft.exercises.length > 0 ? (
          <>
            {activeDraft.exercises.map((exercise) => (
              <ExerciseItem
                key={exercise.id}
                exercise={exercise}
                unit={unit}
                warmupRounding={warmupRounding}
                exerciseSuggestions={exerciseSuggestions}
                onUpdate={updateExercise}
                onDelete={deleteExercise}
                onSetCompleted={settings.autoStartTimer ? handleSetCompleted : undefined}
              />
            ))}

            <button
              type="button"
              onClick={addExercise}
              className="w-full h-[50px] rounded-xl border border-dashed border-key-border hover:border-primary bg-track hover:bg-toggle type-button text-ink inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Plus size={16} strokeWidth={1.8} className="text-accent-text" aria-hidden="true" />
              Add Exercise
            </button>
          </>
        ) : (
          <div className="kinetic-card px-6 py-12 text-center">
            <div className="h-12 w-12 rounded-xl surface-accent-tint border mx-auto mb-4 inline-flex items-center justify-center text-accent-text">
              <Dumbbell size={22} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <h2 className="type-title text-ink">No exercises added yet</h2>
            <p className="type-body-sm text-ink-muted mt-1.5 max-w-[420px] mx-auto">
              Start logging your session locally — auto-saved to this device with optional Google Drive sync in Settings.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
              <button
                type="button"
                onClick={addExercise}
                className="h-[44px] px-5 rounded-xl bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition"
              >
                <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
                Add your first exercise
              </button>

              {workouts.length > 0 ? (
                <button
                  type="button"
                  onClick={handleRepeatLast}
                  className="h-[44px] px-5 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-button-link text-ink inline-flex items-center gap-2 transition-colors"
                >
                  <Copy size={15} strokeWidth={1.7} aria-hidden="true" />
                  Repeat last
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleLoadDemo}
                  className="h-[44px] px-5 rounded-xl border border-hairline bg-canvas hover:bg-toggle type-button-link text-ink inline-flex items-center gap-2 transition-colors"
                >
                  <Sparkles size={15} strokeWidth={1.7} className="text-accent-text" aria-hidden="true" />
                  Load demo workouts
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Workout Notes */}
      <section className="mt-7 kinetic-card p-5">
        <label htmlFor="workout-notes" className="type-mono text-ink-eyebrow block mb-2.5">
          Workout notes
        </label>
        <textarea
          id="workout-notes"
          value={activeDraft.notes ?? ""}
          onChange={(e) => setActiveDraft((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="How did the session feel? Sleep, tempo, cues, pain flags..."
          className="w-full min-h-[100px] p-3.5 rounded-xl border border-hairline bg-canvas type-body-sm text-ink placeholder:text-ink-muted resize-y"
        />
      </section>

      <BottomActionBar
        title={activeDraft.name || "Untitled Workout"}
        subline={`${summary.exerciseCount} exercise${summary.exerciseCount === 1 ? "" : "s"} · ${summary.completedSets}/${summary.totalSets} sets · ${summary.totalVolume.toLocaleString()} ${unit}`}
        ghostLabel={timerRunning ? `Timer ${formatTimerSeconds(secondsLeft)}` : "Rest timer"}
        ghostIcon={<TimerIcon size={16} strokeWidth={1.7} aria-hidden="true" />}
        onGhost={() => navigate("/timer")}
        primaryLabel="Save workout"
        primaryIcon={<Save size={16} strokeWidth={1.8} aria-hidden="true" />}
        onPrimary={handleSave}
      />

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImportWorkout={importSingleWorkout}
        onImportVault={applyVaultImport}
      />

      <DriveBrowserDialog
        open={driveBrowserOpen}
        onOpenChange={setDriveBrowserOpen}
      />
    </div>
  );
}
