import React, { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Cloud,
  Copy,
  Download,
  Dumbbell,
  FilePlus2,
  ListPlus,
  Plus,
  RefreshCw,
  Save,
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
import {
  applyTargetsToWorkout,
  buildTargetMap,
  calculateNextWeightRecommendation,
  normalizeExerciseKey,
} from "@/utils/progressionEngine";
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
    exerciseTargets,
    settings,
    setActiveDraft,
    saveActiveWorkout,
    startNewWorkout,
    repeatLastWorkout,
    importSingleWorkout,
    applyVaultImport,
    upsertExerciseTarget,
    removeExerciseTarget,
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
  const targetMap = useMemo(() => buildTargetMap(exerciseTargets), [exerciseTargets]);

  const exerciseRecommendations = useMemo(() => {
    const map = new Map<
      string,
      {
        recommendation: ReturnType<typeof calculateNextWeightRecommendation>;
        preview: ReturnType<typeof calculateNextWeightRecommendation> | null;
      }
    >();
    for (const ex of activeDraft.exercises) {
      const trimmed = ex.name.trim();
      if (!trimmed) continue;
      const savedTarget = targetMap.get(normalizeExerciseKey(trimmed));
      const recommendation = calculateNextWeightRecommendation({
        exerciseName: trimmed,
        workouts,
        unit,
        settings,
        target: savedTarget,
        excludeWorkoutId: activeDraft.id,
      });
      const hasLoggedSets = ex.sets.some((s) => (s.weight ?? 0) > 0 && s.reps > 0);
      const preview = hasLoggedSets
        ? calculateNextWeightRecommendation({
            exerciseName: trimmed,
            workouts,
            unit,
            settings,
            target: savedTarget,
            excludeWorkoutId: activeDraft.id,
            previewExercise: ex,
          })
        : null;
      map.set(ex.id, { recommendation, preview });
    }
    return map;
  }, [activeDraft.exercises, activeDraft.id, targetMap, workouts, unit, settings]);

  const hasApplicableTargets = useMemo(() => {
    for (const entry of exerciseRecommendations.values()) {
      if (entry.recommendation.recommendedWeight !== null) return true;
    }
    return false;
  }, [exerciseRecommendations]);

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

  const handleApplyTargets = () => {
    const result = applyTargetsToWorkout(
      activeDraft,
      workouts,
      exerciseTargets,
      unit,
      settings,
      () => uuidv4()
    );
    if (result.updatedCount === 0) {
      toast({
        title: "No targets available",
        description: "Log one session with weight and reps first or pin a custom target.",
      });
      return;
    }
    setActiveDraft(result.workout);
    toast({
      title: "Next targets applied",
      description: `Updated ${result.updatedCount} exercise${result.updatedCount === 1 ? "" : "s"} with recommended loads.`,
    });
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
      description: "6 sample sessions added for charts, PRs, and next targets.",
    });
  };

  const actionChip =
    "min-h-[44px] sm:h-[40px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-1.5 transition whitespace-nowrap disabled:opacity-40";

  return (
    <div className="max-w-[1069px] mx-auto px-4 sm:px-8 pt-6 sm:pt-12 pb-[196px] md:pb-[140px]">
      {/* Session Header */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="type-mono text-accent-text mb-2">Active session</h1>
            <input
              type="text"
              value={activeDraft.name}
              onChange={(e) => setActiveDraft((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Workout name"
              aria-label="Workout name"
              className="w-full min-h-[46px] type-heading-lg text-ink bg-transparent border-b border-transparent focus:border-key-border rounded-[10px] p-0 placeholder:text-ink-muted"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              type="date"
              value={activeDraft.date}
              onChange={(e) => setActiveDraft((prev) => ({ ...prev, date: e.target.value }))}
              aria-label="Workout date"
              className="h-[44px] px-4 rounded-[14px] border border-key-border bg-track type-body-sm text-ink tabular-nums"
            />
          </div>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleNewSession} className={actionChip}>
            <FilePlus2 size={15} strokeWidth={1.7} aria-hidden="true" />
            New
          </button>

          {workouts.length > 0 ? (
            <button type="button" onClick={handleRepeatLast} className={actionChip}>
              <Copy size={15} strokeWidth={1.7} aria-hidden="true" />
              Repeat last
            </button>
          ) : null}

          {hasApplicableTargets ? (
            <button
              type="button"
              onClick={handleApplyTargets}
              className="min-h-[44px] sm:h-[40px] px-4 rounded-full bg-primary-container text-on-primary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
              Apply next targets
            </button>
          ) : null}

          <button type="button" onClick={() => setImportOpen(true)} className={actionChip}>
            <Upload size={15} strokeWidth={1.7} aria-hidden="true" />
            Import
          </button>

          <button type="button" onClick={handleExport} className={actionChip}>
            <Download size={15} strokeWidth={1.7} aria-hidden="true" />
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
                <Cloud size={15} strokeWidth={1.7} aria-hidden="true" />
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
                  size={15}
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
              <Cloud size={15} strokeWidth={1.7} aria-hidden="true" />
              Drive sync (optional)
            </button>
          )}
        </div>
      </div>

      {/* Live Metric Cards */}
      <div className="mt-7 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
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
      <section className="mt-8 space-y-4" aria-label="Workout exercises">
        {activeDraft.exercises.length > 0 ? (
          <>
            {activeDraft.exercises.map((exercise) => {
              const entry = exerciseRecommendations.get(exercise.id);
              const savedTarget = exercise.name.trim()
                ? targetMap.get(normalizeExerciseKey(exercise.name))
                : undefined;
              return (
                <ExerciseItem
                  key={exercise.id}
                  exercise={exercise}
                  unit={unit}
                  warmupRounding={warmupRounding}
                  exerciseSuggestions={exerciseSuggestions}
                  recommendation={entry?.recommendation ?? null}
                  nextSessionPreview={entry?.preview ?? null}
                  savedTarget={savedTarget}
                  onSaveTarget={(target) => {
                    upsertExerciseTarget(target);
                    toast({
                      title: "Target rule saved",
                      description: `Updated progression settings for ${target.exerciseName}.`,
                    });
                  }}
                  onResetTarget={(name) => {
                    removeExerciseTarget(name);
                    toast({
                      title: "Rule reset",
                      description: `${name} now uses your global progression defaults.`,
                    });
                  }}
                  onUpdate={updateExercise}
                  onDelete={deleteExercise}
                  onSetCompleted={settings.autoStartTimer ? handleSetCompleted : undefined}
                />
              );
            })}

            <button
              type="button"
              onClick={addExercise}
              className="w-full h-[52px] rounded-full border border-dashed border-key-border hover:border-primary bg-track hover:bg-toggle active:brightness-95 type-button text-ink inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Plus size={16} strokeWidth={1.8} className="text-accent-text" aria-hidden="true" />
              Add Exercise
            </button>
          </>
        ) : (
          <div className="m3-card px-6 py-12 text-center">
            <div className="h-12 w-12 rounded-[14px] bg-primary-container text-on-primary-container mx-auto mb-4 inline-flex items-center justify-center">
              <Dumbbell size={22} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <h2 className="type-title text-ink">No exercises added yet</h2>
            <p className="type-body-sm text-ink-muted mt-1.5 max-w-[440px] mx-auto">
              Log your first exercise to save it on this device. Once a lift is recorded, KineticLog calculates your next target weight from local history or Google Drive sync.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
              <button
                type="button"
                onClick={addExercise}
                className="h-[44px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
              >
                <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
                Add your first exercise
              </button>

              {workouts.length > 0 ? (
                <button
                  type="button"
                  onClick={handleRepeatLast}
                  className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-button-link inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
                >
                  <Copy size={15} strokeWidth={1.7} aria-hidden="true" />
                  Repeat last
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleLoadDemo}
                  className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-button-link inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
                >
                  <ListPlus size={15} strokeWidth={1.7} aria-hidden="true" />
                  Load demo workouts
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Workout Notes */}
      <section className="mt-8 m3-card p-5 sm:p-6">
        <label htmlFor="workout-notes" className="type-mono text-ink-eyebrow block mb-2.5">
          Workout notes
        </label>
        <textarea
          id="workout-notes"
          value={activeDraft.notes ?? ""}
          onChange={(e) => setActiveDraft((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="Session notes, sleep, tempo, cues, or pain flags..."
          className="w-full min-h-[100px] p-4 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink placeholder:text-ink-muted resize-y focus:border-primary"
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
