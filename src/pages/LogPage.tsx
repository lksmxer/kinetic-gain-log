import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Cloud,
  Copy,
  Download,
  Dumbbell,
  FilePlus2,
  ListPlus,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Save,
  Timer as TimerIcon,
  Upload,
} from "lucide-react";
import { createId } from "@/lib/utils";
import type { Exercise, Workout } from "@/models/workout";
import { useWorkoutStore } from "@/lib/store";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { formatTimerSeconds, useRestTimer, useRestTimerActions } from "@/hooks/use-rest-timer";
import {
  buildExercisePrBaselineMap,
  buildWorkoutSaveSummary,
  calculateWorkoutSummary,
  convertWeight,
  getUniqueExerciseNames,
  type WorkoutSaveSummary,
} from "@/utils/workoutCalculations";
import {
  applyTargetsToWorkout,
  buildTargetMap,
  calculateNextWeightRecommendation,
  normalizeExerciseKey,
} from "@/utils/progressionEngine";
import { downloadWorkout } from "@/utils/fileUtils";
import { toast } from "@/hooks/use-toast";
import ExerciseItem from "@/components/ExerciseItem";
import { InlineRestTimerBar } from "@/components/InlineRestTimerBar";
import { MetricCard } from "@/components/MetricCard";
import { BottomActionBar } from "@/components/BottomActionBar";

const ExercisePickerSheet = lazy(() =>
  import("@/components/ExercisePickerSheet").then((m) => ({ default: m.ExercisePickerSheet }))
);
const ExerciseHistorySheet = lazy(() =>
  import("@/components/ExerciseHistorySheet").then((m) => ({ default: m.ExerciseHistorySheet }))
);
const ImportDialog = lazy(() => import("@/components/ImportDialog"));
const DriveBrowserDialog = lazy(() =>
  import("@/components/DriveBrowserDialog").then((m) => ({ default: m.DriveBrowserDialog }))
);
const WorkoutSummarySheet = lazy(() =>
  import("@/components/WorkoutSummarySheet").then((m) => ({ default: m.WorkoutSummarySheet }))
);

function LogBottomBar({
  title,
  subline,
  onSave,
}: {
  title: string;
  subline: string;
  onSave: () => void;
}) {
  const navigate = useNavigate();
  const { isRunning, secondsLeft, startDefault } = useRestTimer();

  return (
    <BottomActionBar
      title={title}
      subline={subline}
      ghostLabel={isRunning ? `Rest ${formatTimerSeconds(secondsLeft)}` : "Rest timer"}
      ghostIcon={<TimerIcon size={15} strokeWidth={1.8} aria-hidden="true" />}
      onGhost={() => {
        if (!isRunning) startDefault();
        navigate("/timer");
      }}
      primaryLabel="Save workout"
      primaryIcon={<Save size={15} strokeWidth={1.8} aria-hidden="true" />}
      onPrimary={onSave}
    />
  );
}

export default function LogPage() {
  const navigate = useNavigate();
  const {
    workouts,
    activeDraft,
    exerciseTargets,
    customExercises,
    settings,
    setActiveDraft,
    saveActiveWorkout,
    startNewWorkout,
    repeatLastWorkout,
    repeatWorkout,
    importSingleWorkout,
    applyVaultImport,
    upsertExerciseTarget,
    removeExerciseTarget,
    addCustomExercise,
    removeCustomExercise,
    loadDemoData,
  } = useWorkoutStore();
  const { status: driveStatus, saveWorkoutToDrive, syncNow } = useDriveSync();
  const { startDefault } = useRestTimerActions();

  const [importOpen, setImportOpen] = useState(false);
  const [driveBrowserOpen, setDriveBrowserOpen] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [sessionMenuAlignRight, setSessionMenuAlignRight] = useState(false);

  useEffect(() => {
    if (!sessionMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSessionMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sessionMenuOpen]);
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    exerciseId: string | null;
    currentName: string;
  }>({ open: false, exerciseId: null, currentName: "" });
  const [historyExerciseName, setHistoryExerciseName] = useState<string | null>(null);
  const [saveSummary, setSaveSummary] = useState<WorkoutSaveSummary | null>(null);
  const openExerciseHistory = useCallback((exerciseName: string) => {
    const trimmed = exerciseName.trim();
    if (trimmed) setHistoryExerciseName(trimmed);
  }, []);

  const unit = activeDraft.unit ?? settings.unit;
  const effortScale = settings.effortScale ?? "rir";
  const warmupRounding = settings.warmupRounding ?? 5;
  const summary = useMemo(() => calculateWorkoutSummary(activeDraft), [activeDraft]);
  const exerciseSuggestions = useMemo(() => getUniqueExerciseNames(workouts), [workouts]);
  const targetMap = useMemo(() => buildTargetMap(exerciseTargets), [exerciseTargets]);
  const pinnedTemplates = useMemo(() => workouts.filter((w) => w.isTemplate), [workouts]);
  const prBaselineMap = useMemo(
    () => buildExercisePrBaselineMap(workouts, unit, activeDraft.id),
    [workouts, unit, activeDraft.id]
  );
  const previousSetsByKey = useMemo(() => {
    const map = new Map<string, Workout["exercises"][number]["sets"]>();
    for (const w of workouts) {
      if (w.id === activeDraft.id) continue;
      const fromUnit = w.unit ?? unit;
      for (const ex of w.exercises) {
        const key = normalizeExerciseKey(ex.name);
        if (!key || map.has(key)) continue;
        const working = ex.sets
          .filter((s) => !s.isWarmup && ((s.weight ?? 0) > 0 || s.reps > 0))
          .map((s) =>
            fromUnit === unit || typeof s.weight !== "number"
              ? s
              : { ...s, weight: convertWeight(s.weight, fromUnit, unit) }
          );
        if (working.length > 0) map.set(key, working);
      }
    }
    return map;
  }, [workouts, activeDraft.id, unit]);

  const exerciseNamesSignature = activeDraft.exercises
    .map((ex) => ex.name.trim())
    .filter(Boolean)
    .join("\0");

  const exerciseRecommendations = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateNextWeightRecommendation>>();
    if (!exerciseNamesSignature) return map;
    for (const trimmed of exerciseNamesSignature.split("\0")) {
      const key = normalizeExerciseKey(trimmed);
      if (!key || map.has(key)) continue;
      map.set(
        key,
        calculateNextWeightRecommendation({
          exerciseName: trimmed,
          workouts,
          unit,
          settings,
          target: targetMap.get(key),
          excludeWorkoutId: activeDraft.id,
        })
      );
    }
    return map;
  }, [exerciseNamesSignature, activeDraft.id, targetMap, workouts, unit, settings]);

  const hasApplicableTargets = useMemo(() => {
    for (const recommendation of exerciseRecommendations.values()) {
      if (recommendation.recommendedWeight !== null) return true;
    }
    return false;
  }, [exerciseRecommendations]);

  const openAddExercisePicker = useCallback(() => {
    setPickerState({ open: true, exerciseId: null, currentName: "" });
  }, []);

  const openEditExercisePicker = useCallback((exerciseId: string, currentName: string) => {
    setPickerState({ open: true, exerciseId, currentName });
  }, []);

  const handleSelectExerciseName = useCallback(
    (selectedName: string) => {
      if (pickerState.exerciseId === null) {
        const newExercise: Exercise = {
          id: createId(),
          name: selectedName,
          sets: [],
          notes: "",
        };
        setActiveDraft((prev) => ({
          ...prev,
          exercises: [...prev.exercises, newExercise],
        }));
      } else {
        setActiveDraft((prev) => ({
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === pickerState.exerciseId ? { ...ex, name: selectedName } : ex
          ),
        }));
      }
    },
    [pickerState.exerciseId, setActiveDraft]
  );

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
    const priorWorkouts = workouts;
    const saved = saveActiveWorkout();
    if (saved.exercises.length > 0) {
      setSaveSummary(buildWorkoutSaveSummary(saved, priorWorkouts, unit));
      return;
    }
    toast({
      title: "Workout saved",
      description: `${saved.name} saved to your local log.`,
    });
  };

  const handleExport = () => {
    downloadWorkout(activeDraft);
    toast({
      title: "Workout exported",
      description: "Downloaded as a portable JSON file.",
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
      () => createId()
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
    "min-h-[44px] sm:h-[40px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40";

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-[188px] md:pb-[128px]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h1 className="type-mono text-accent-text mb-1.5">Active session</h1>
            <input
              type="text"
              value={activeDraft.name}
              onChange={(e) => setActiveDraft((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Workout name"
              aria-label="Workout name"
              className="w-full min-h-[48px] type-heading-lg text-ink bg-transparent rounded-[12px] p-0 placeholder:text-ink-muted"
            />
          </div>

          <input
            type="date"
            value={activeDraft.date}
            onChange={(e) => setActiveDraft((prev) => ({ ...prev, date: e.target.value }))}
            aria-label="Workout date"
            className="h-[44px] px-4 rounded-[16px] bg-track type-body-sm text-ink tabular-nums shrink-0"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleApplyTargets}
            disabled={!hasApplicableTargets}
            className="min-h-[44px] sm:h-[40px] px-4 rounded-full bg-primary-container text-on-primary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40"
          >
            <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
            Apply next targets
          </button>

          <button
            type="button"
            onClick={handleRepeatLast}
            disabled={workouts.length === 0}
            className={actionChip}
          >
            <Copy size={15} strokeWidth={1.8} aria-hidden="true" />
            Repeat last
          </button>

          <div className="relative sm:hidden">
            <button
              type="button"
              onClick={(e) => {
                if (!sessionMenuOpen) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setSessionMenuAlignRight(rect.left + 204 > window.innerWidth);
                }
                setSessionMenuOpen((v) => !v);
              }}
              aria-expanded={sessionMenuOpen}
              className={actionChip}
            >
              <MoreHorizontal size={15} strokeWidth={1.8} aria-hidden="true" />
              Session
            </button>
            {sessionMenuOpen ? (
              <>
                <div
                  aria-hidden="true"
                  className="fixed inset-0 z-40"
                  onClick={() => setSessionMenuOpen(false)}
                />
                <div
                  role="menu"
                  className={`absolute ${sessionMenuAlignRight ? "right-0" : "left-0"} top-[48px] z-50 min-w-[192px] max-w-[calc(100vw-24px)] rounded-[16px] bg-surface-highest border border-hairline shadow-stuck p-1.5 flex flex-col gap-0.5`}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSessionMenuOpen(false);
                      handleNewSession();
                    }}
                    className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                  >
                    <FilePlus2 size={15} aria-hidden="true" />
                    New
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSessionMenuOpen(false);
                      setImportOpen(true);
                    }}
                    className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                  >
                    <Upload size={15} aria-hidden="true" />
                    Import
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSessionMenuOpen(false);
                      handleExport();
                    }}
                    className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                  >
                    <Download size={15} aria-hidden="true" />
                    Export
                  </button>
                  {driveStatus === "connected" || driveStatus === "syncing" ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSessionMenuOpen(false);
                          void handleDriveSave();
                        }}
                        className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                      >
                        <Cloud size={15} aria-hidden="true" />
                        Save to Drive
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSessionMenuOpen(false);
                          void syncNow();
                        }}
                        className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                      >
                        <RefreshCw
                          size={14}
                          className={driveStatus === "syncing" ? "animate-spin" : ""}
                          aria-hidden="true"
                        />
                        Sync
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSessionMenuOpen(false);
                          setDriveBrowserOpen(true);
                        }}
                        className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                      >
                        <Cloud size={15} aria-hidden="true" />
                        Drive files
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSessionMenuOpen(false);
                        navigate("/settings");
                      }}
                      className="h-[44px] px-3 rounded-[12px] text-left type-tab text-ink hover:bg-toggle inline-flex items-center gap-2.5"
                    >
                      <Cloud size={15} aria-hidden="true" />
                      Drive sync
                    </button>
                  )}
                </div>
              </>
            ) : null}
          </div>

          <button type="button" onClick={handleNewSession} className={`hidden sm:inline-flex ${actionChip.replace("inline-flex", "")}`}>
            <FilePlus2 size={15} strokeWidth={1.8} aria-hidden="true" />
            New
          </button>

          <button type="button" onClick={() => setImportOpen(true)} className={`hidden sm:inline-flex ${actionChip.replace("inline-flex", "")}`}>
            <Upload size={15} strokeWidth={1.8} aria-hidden="true" />
            Import
          </button>

          <button type="button" onClick={handleExport} className={`hidden sm:inline-flex ${actionChip.replace("inline-flex", "")}`}>
            <Download size={15} strokeWidth={1.8} aria-hidden="true" />
            Export
          </button>

          {driveStatus === "connected" || driveStatus === "syncing" ? (
            <>
              <button
                type="button"
                onClick={handleDriveSave}
                className="hidden sm:inline-flex min-h-[44px] sm:h-[40px] px-4 rounded-full bg-primary-container text-on-primary-container hover:brightness-110 type-tab items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Cloud size={15} strokeWidth={1.8} aria-hidden="true" />
                Save to Drive
              </button>
              <button
                type="button"
                onClick={() => syncNow()}
                aria-label="Sync with Google Drive"
                className={`hidden sm:inline-flex ${actionChip.replace("inline-flex", "")}`}
              >
                <RefreshCw
                  size={14}
                  strokeWidth={1.8}
                  className={driveStatus === "syncing" ? "animate-spin" : ""}
                  aria-hidden="true"
                />
                Sync
              </button>
              <button type="button" onClick={() => setDriveBrowserOpen(true)} className={`hidden sm:inline-flex ${actionChip.replace("inline-flex", "")}`}>
                Drive files
              </button>
            </>
          ) : (
            <button type="button" onClick={() => navigate("/settings")} className={`hidden sm:inline-flex ${actionChip.replace("inline-flex", "")}`}>
              <Cloud size={15} strokeWidth={1.8} aria-hidden="true" />
              Drive sync (optional)
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-6">
        <MetricCard label="Exercises" value={summary.exerciseCount} />
        <MetricCard
          label="Working sets"
          value={`${summary.completedSets}/${summary.totalSets}`}
          sub={`${summary.totalReps} reps`}
        />
        <MetricCard
          label="Volume"
          value={Math.round(summary.totalVolume)}
          unit={unit}
        />
        <MetricCard
          label="Top est. 1RM"
          value={summary.topOneRepMax ? Number(summary.topOneRepMax.toFixed(1)) : 0}
          decimals={summary.topOneRepMax ? 1 : 0}
          unit={summary.topOneRepMax ? unit : undefined}
          sub={summary.topOneRepMaxExercise ?? "Log a working set"}
          tone={summary.topOneRepMax ? "accent" : "default"}
        />
      </div>

      <InlineRestTimerBar />

      <div className="mb-6">
        <textarea
          value={activeDraft.notes ?? ""}
          onChange={(e) => setActiveDraft((prev) => ({ ...prev, notes: e.target.value }))}
          placeholder="Session notes (sleep, pain, cues, PRs)..."
          aria-label="Session notes"
          rows={2}
          className="w-full rounded-[16px] bg-track px-4 py-3 type-body-sm text-ink placeholder:text-ink-muted focus:ring-2 focus:ring-primary resize-y"
        />
      </div>

      <div className="space-y-4">
        {activeDraft.exercises.length === 0 ? (
          <div className="m3-card px-6 py-12 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-[20px] bg-primary-container text-on-primary-container inline-flex items-center justify-center">
              <Dumbbell size={24} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <h2 className="type-title text-ink">No exercises added yet</h2>
            <p className="type-body-sm text-ink-muted mt-1.5 max-w-[420px] mx-auto">
              Pick an exercise from the searchable sheet, repeat your last session, or load the
              6-session sample block to inspect live targets and charts.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
              <button
                type="button"
                onClick={openAddExercisePicker}
                className="h-[44px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition-colors"
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                Add Exercise
              </button>
              {workouts.length === 0 ? (
                <button
                  type="button"
                  onClick={handleLoadDemo}
                  className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-tab inline-flex items-center gap-2 transition-colors"
                >
                  <ListPlus size={15} strokeWidth={1.8} aria-hidden="true" />
                  Load 6-session demo
                </button>
              ) : null}
            </div>
            {pinnedTemplates.length > 0 ? (
              <div className="mt-6 pt-5 border-t border-hairline flex flex-col items-center gap-2.5">
                <p className="type-key text-ink-muted">Start from template</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {pinnedTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        repeatWorkout(tpl);
                        toast({
                          title: "Template loaded",
                          description: `Started ${tpl.name}.`,
                        });
                      }}
                      className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            {activeDraft.exercises.map((exercise) => {
              const trimmed = exercise.name.trim();
              const exerciseKey = trimmed ? normalizeExerciseKey(trimmed) : "";
              const recommendation = exerciseKey
                ? exerciseRecommendations.get(exerciseKey) ?? null
                : null;
              const savedTarget = exerciseKey ? targetMap.get(exerciseKey) : undefined;
              const previousSets = exerciseKey ? previousSetsByKey.get(exerciseKey) : undefined;

              return (
                <ExerciseItem
                  key={exercise.id}
                  exercise={exercise}
                  unit={unit}
                  effortScale={effortScale}
                  warmupRounding={warmupRounding}
                  recommendation={recommendation}
                  workouts={workouts}
                  settings={settings}
                  workoutId={activeDraft.id}
                  savedTarget={savedTarget}
                  previousSets={previousSets}
                  prBaseline={exerciseKey ? prBaselineMap.get(exerciseKey) : undefined}
                  onRequestPicker={openEditExercisePicker}
                  onOpenHistory={openExerciseHistory}
                  onSaveTarget={upsertExerciseTarget}
                  onResetTarget={removeExerciseTarget}
                  onUpdate={updateExercise}
                  onDelete={deleteExercise}
                  onSetCompleted={handleSetCompleted}
                />
              );
            })}

            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={openAddExercisePicker}
                className="h-[48px] px-6 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 type-button-link inline-flex items-center gap-2 transition-colors"
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                Add Exercise
              </button>
            </div>
          </>
        )}
      </div>

      <LogBottomBar
        title={activeDraft.name || "Active session"}
        subline={`${summary.exerciseCount} exercises · ${summary.completedSets}/${summary.totalSets} sets · ${summary.totalVolume.toLocaleString()} ${unit}`}
        onSave={handleSave}
      />

      {pickerState.open ? (
        <Suspense fallback={null}>
          <ExercisePickerSheet
            open={pickerState.open}
            onOpenChange={(open) => setPickerState((prev) => ({ ...prev, open }))}
            recentExercises={exerciseSuggestions}
            customExercises={customExercises}
            currentName={pickerState.currentName}
            title={pickerState.exerciseId === null ? "Add exercise" : "Change exercise"}
            onSelect={handleSelectExerciseName}
            onAddCustomExercise={addCustomExercise}
            onRemoveCustomExercise={removeCustomExercise}
          />
        </Suspense>
      ) : null}

      {historyExerciseName !== null ? (
        <Suspense fallback={null}>
          <ExerciseHistorySheet
            open={historyExerciseName !== null}
            onOpenChange={(open) => {
              if (!open) setHistoryExerciseName(null);
            }}
            exerciseName={historyExerciseName}
            workouts={workouts}
            unit={unit}
            effortScale={effortScale}
            excludeWorkoutId={activeDraft.id}
          />
        </Suspense>
      ) : null}

      {importOpen ? (
        <Suspense fallback={null}>
          <ImportDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            onImportWorkout={(w, mode) => {
              importSingleWorkout(w, mode);
              toast({
                title: mode === "save" ? "Workout saved" : "Workout opened",
                description: `${w.name} loaded into your session.`,
              });
            }}
            onImportVault={(vault, mode) => {
              applyVaultImport(vault, mode);
              toast({
                title: mode === "replace" ? "Backup restored" : "Backup merged",
                description: `${vault.workouts.length} workouts processed.`,
              });
            }}
          />
        </Suspense>
      ) : null}

      {driveBrowserOpen ? (
        <Suspense fallback={null}>
          <DriveBrowserDialog open={driveBrowserOpen} onOpenChange={setDriveBrowserOpen} />
        </Suspense>
      ) : null}

      {saveSummary !== null ? (
        <Suspense fallback={null}>
          <WorkoutSummarySheet
            open={saveSummary !== null}
            onOpenChange={(open) => {
              if (!open) setSaveSummary(null);
            }}
            summary={saveSummary}
            unit={unit}
            onViewProgress={() => navigate("/progress")}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
