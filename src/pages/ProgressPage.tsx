import React, { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Dumbbell,
  Equal,
  ListPlus,
  Play,
  SlidersHorizontal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkoutStore } from "@/lib/store";
import { useTheme } from "@/hooks/use-theme";
import { useDriveSync } from "@/hooks/use-drive-sync";
import {
  aggregateVolumeAcrossWorkouts,
  calculateOneRepMax,
  calculateOneRepMaxPercentages,
  calculatePersonalRecords,
  calculateStrengthProgress,
  calculateVolumeByExercise,
  getUniqueExerciseNames,
} from "@/utils/workoutCalculations";
import { calculateWeeklyMuscleVolume } from "@/utils/muscleVolume";
import {
  buildTargetMap,
  calculateAllNextTargets,
  formatProgressionModelLabel,
  normalizeExerciseKey,
  type NextWeightRecommendation,
  type ProgressionAction,
} from "@/utils/progressionEngine";
import { downloadBlob, exportVaultToText } from "@/utils/fileUtils";
import { SectionHeader } from "@/components/SectionHeader";
import { MetricCard } from "@/components/MetricCard";
import { BottomActionBar } from "@/components/BottomActionBar";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { ProgressionModel, WeightUnit } from "@/models/workout";

type ProgressTab = "targets" | "strength" | "volume" | "1rm";
type VolumeScope = "active" | "all";

const TAB_ORDER: { id: ProgressTab; label: string; short: string }[] = [
  { id: "targets", label: "Next Targets", short: "Targets" },
  { id: "strength", label: "Strength Progress", short: "Strength" },
  { id: "volume", label: "Volume Analysis", short: "Volume" },
  { id: "1rm", label: "One-Rep Max", short: "1RM" },
];

const MODEL_OPTIONS: { id: ProgressionModel; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "double", label: "Double" },
  { id: "top_set_rir", label: "Top-Set RIR" },
  { id: "linear", label: "Linear" },
];

function targetBadge(action: ProgressionAction, deltaWeight: number, unit: WeightUnit) {
  switch (action) {
    case "increase":
      return {
        label: `+${deltaWeight} ${unit}`,
        className: "text-positive bg-surface-low",
        Icon: ArrowUpRight,
      };
    case "deload":
      return {
        label: `${deltaWeight} ${unit}`,
        className: "text-warning bg-surface-low",
        Icon: ArrowDownRight,
      };
    case "custom":
      return {
        label: "Pinned",
        className: "text-accent-text bg-surface-low",
        Icon: SlidersHorizontal,
      };
    case "hold":
      return {
        label: "Hold",
        className: "text-ink-soft bg-surface-low",
        Icon: Equal,
      };
    default:
      return {
        label: "Log 1x",
        className: "text-ink-muted bg-surface-low",
        Icon: Equal,
      };
  }
}

export default function ProgressPage() {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { status: driveStatus } = useDriveSync();
  const {
    workouts,
    activeDraft,
    exerciseTargets,
    customExercises,
    settings,
    upsertExerciseTarget,
    removeExerciseTarget,
    startWorkoutFromTargets,
    exportVault,
    loadDemoData,
  } = useWorkoutStore();

  const [tab, setTab] = useState<ProgressTab>("targets");
  const [volumeScope, setVolumeScope] = useState<VolumeScope>("all");
  const [muscleWindowDays, setMuscleWindowDays] = useState<7 | 30>(7);
  const [selectedExercise, setSelectedExercise] = useState<string>("");
  const [expanded1RM, setExpanded1RM] = useState<string | null>(null);
  const [selectedForSession, setSelectedForSession] = useState<string[]>([]);
  const [editingRuleName, setEditingRuleName] = useState<string | null>(null);
  const [ruleStep, setRuleStep] = useState("2.5");
  const [ruleMin, setRuleMin] = useState("5");
  const [ruleMax, setRuleMax] = useState("8");
  const [ruleRir, setRuleRir] = useState("2");
  const [ruleManual, setRuleManual] = useState("");
  const [ruleModel, setRuleModel] = useState<ProgressionModel>("auto");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const muscleVolume = useMemo(
    () => calculateWeeklyMuscleVolume(workouts, customExercises, muscleWindowDays),
    [workouts, customExercises, muscleWindowDays]
  );

  const unit = settings.unit;
  const isDark = theme === "dark";

  // Read live theme tokens from CSS variables so charts follow Material You accent changes.
  const chartColors = {
    primary: "var(--primary-bright)",
    bar: "var(--primary)",
    secondary: "var(--accent-mid)",
    grid: "var(--hairline)",
    tick: "var(--ink-subtle)",
    tooltipBg: "var(--surface-low)",
    tooltipBorder: "var(--hairline)",
    tooltipText: "var(--ink)",
    cursor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
  };

  const targetMap = useMemo(() => buildTargetMap(exerciseTargets), [exerciseTargets]);

  const allTargets = useMemo(
    () => calculateAllNextTargets(workouts, exerciseTargets, unit, settings),
    [workouts, exerciseTargets, unit, settings]
  );

  const actionableTargets = useMemo(
    () => allTargets.filter((t) => t.recommendedWeight !== null),
    [allTargets]
  );

  const increaseCount = useMemo(
    () => allTargets.filter((t) => t.action === "increase").length,
    [allTargets]
  );

  const allExercises = useMemo(() => {
    const combined = activeDraft.exercises.length > 0 ? [activeDraft, ...workouts] : workouts;
    return getUniqueExerciseNames(combined);
  }, [workouts, activeDraft]);

  const activeExerciseName =
    selectedExercise && allExercises.includes(selectedExercise)
      ? selectedExercise
      : allExercises[0] ?? "";

  const prs = useMemo(() => calculatePersonalRecords(workouts, unit), [workouts, unit]);

  const progressPoints = useMemo(
    () => (activeExerciseName ? calculateStrengthProgress(workouts, activeExerciseName, unit) : []),
    [workouts, activeExerciseName, unit]
  );

  const volumeData = useMemo(() => {
    if (volumeScope === "active") {
      return calculateVolumeByExercise(activeDraft, unit).filter((v) => v.totalVolume > 0);
    }
    return aggregateVolumeAcrossWorkouts(workouts, unit).filter((v) => v.totalVolume > 0);
  }, [volumeScope, activeDraft, workouts, unit]);

  const oneRmRows = useMemo(() => {
    const byName = new Map<string, { name: string; e1rm: number; source: string }>();
    for (const workout of workouts) {
      for (const ex of workout.exercises) {
        const name = ex.name.trim();
        if (!name) continue;
        const val = calculateOneRepMax(ex, workout.unit, unit);
        if (!val) continue;
        const key = name.toLowerCase();
        const existing = byName.get(key);
        if (!existing || val > existing.e1rm) {
          byName.set(key, { name, e1rm: Math.round(val * 10) / 10, source: workout.date });
        }
      }
    }
    for (const ex of activeDraft.exercises) {
      const name = ex.name.trim();
      if (!name) continue;
      const val = calculateOneRepMax(ex, activeDraft.unit, unit);
      if (!val) continue;
      const key = name.toLowerCase();
      const existing = byName.get(key);
      if (!existing || val > existing.e1rm) {
        byName.set(key, { name, e1rm: Math.round(val * 10) / 10, source: "Active session" });
      }
    }
    return Array.from(byName.values()).sort((a, b) => b.e1rm - a.e1rm);
  }, [workouts, activeDraft, unit]);

  const handleLoadDemo = () => {
    loadDemoData();
    toast({
      title: "Demo data loaded",
      description: "6 progressive sessions added so you can explore targets and charts.",
    });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + dir + TAB_ORDER.length) % TAB_ORDER.length;
    setTab(TAB_ORDER[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const openRuleEditor = (rec: NextWeightRecommendation) => {
    if (editingRuleName === rec.exerciseName) {
      setEditingRuleName(null);
      return;
    }
    const saved = targetMap.get(normalizeExerciseKey(rec.exerciseName));
    setEditingRuleName(rec.exerciseName);
    setRuleStep(String(saved?.increment ?? rec.increment));
    setRuleMin(String(saved?.repRangeMin ?? rec.targetRepsMin));
    setRuleMax(String(saved?.repRangeMax ?? rec.targetRepsMax));
    setRuleRir(String(saved?.targetRir ?? rec.targetRir));
    setRuleManual(saved?.manualTargetWeight ? String(saved.manualTargetWeight) : "");
    setRuleModel(saved?.progressionModel ?? "auto");
  };

  const handleSaveRule = (e: React.FormEvent, exerciseName: string) => {
    e.preventDefault();
    const step = parseFloat(ruleStep);
    const min = parseInt(ruleMin, 10);
    const max = parseInt(ruleMax, 10);
    const rir = parseFloat(ruleRir);
    const manual = ruleManual.trim() ? parseFloat(ruleManual) : undefined;
    const safeMin = Number.isFinite(min) && min >= 1 ? Math.min(50, min) : 5;
    upsertExerciseTarget({
      exerciseName,
      increment: Number.isFinite(step) && step > 0 ? step : unit === "lb" ? 5 : 2.5,
      repRangeMin: safeMin,
      repRangeMax: Number.isFinite(max) && max >= safeMin ? Math.min(50, max) : Math.max(safeMin, 8),
      targetRir: Number.isFinite(rir) ? Math.max(0, Math.min(5, rir)) : 2,
      manualTargetWeight:
        manual !== undefined && Number.isFinite(manual) && manual > 0 ? manual : undefined,
      progressionModel: ruleModel,
    });
    setEditingRuleName(null);
    toast({
      title: "Target rule saved",
      description: `Saved next-workout settings for ${exerciseName}.`,
    });
  };

  const toggleSessionSelection = (name: string) => {
    setSelectedForSession((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleStartFromTargets = () => {
    const chosen =
      selectedForSession.length > 0
        ? actionableTargets.filter((t) => selectedForSession.includes(t.exerciseName))
        : actionableTargets;

    if (chosen.length === 0) {
      toast({
        title: "No targets ready yet",
        description: "Save a workout with weight and reps first or pin a custom target.",
      });
      return;
    }

    startWorkoutFromTargets(
      chosen.map((t) => ({
        exerciseName: t.exerciseName,
        weight: t.recommendedWeight ?? 0,
        reps: t.suggestedReps,
        rir: t.targetRir,
      })),
      selectedForSession.length > 0 ? "Target Session" : "Next Session Targets"
    );
    toast({
      title: "Session loaded from targets",
      description: `Pre-filled ${chosen.length} lift${chosen.length === 1 ? "" : "s"} with 3 sets each.`,
    });
    navigate("/log");
  };

  const handleExportVault = () => {
    downloadBlob(
      "kinetic-log-vault.json",
      exportVaultToText(exportVault()),
      "application/json"
    );
    toast({
      title: "Vault exported",
      description: "Saved workouts, settings, and target rules to kinetic-log-vault.json.",
    });
  };

  const hasAnyData =
    workouts.length > 0 || activeDraft.exercises.length > 0 || exerciseTargets.length > 0;
  const syncLabel =
    driveStatus === "connected" || driveStatus === "syncing"
      ? "Synced with Google Drive"
      : "Calculated from local history";

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-8 pt-6 sm:pt-12 pb-[188px] md:pb-[132px]">
      <SectionHeader
        eyebrow="Progress"
        title="Measure what moves."
        intro="Auto-selected next-workout target weights, estimated 1RM curves, volume, and personal records."
      />

      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard
          label="Ready to progress"
          value={increaseCount}
          decimals={0}
          tone={increaseCount > 0 ? "accent" : "default"}
          sub={
            actionableTargets.length > 0
              ? `${actionableTargets.length} lifts with targets`
              : "Log 1 session"
          }
        />
        <MetricCard
          label="Best est. 1RM"
          value={prs.bestE1rm}
          decimals={1}
          unit={unit}
          sub={prs.bestE1rmExercise ?? "No logged sets"}
        />
        <MetricCard
          label="Heaviest set"
          value={prs.heaviestWeight}
          decimals={1}
          unit={unit}
          sub={prs.heaviestExercise ?? "None yet"}
        />
        <MetricCard
          label="Sessions"
          value={prs.totalWorkouts}
          decimals={0}
          sub={`${prs.totalSets} working sets`}
        />
      </div>

      {/* M3 Segmented Pill Track with checkmark on active segment */}
      <div className="mt-7 flex justify-start sm:justify-center">
        <div
          role="tablist"
          aria-label="Progress views"
          className="grid grid-cols-4 w-full sm:inline-flex sm:w-auto items-center gap-1 rounded-full bg-track p-1"
        >
          {TAB_ORDER.map((item, idx) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`min-w-0 h-[44px] sm:h-[40px] px-1.5 sm:px-4 rounded-full type-tab inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap active:brightness-95 ${
                  active
                    ? "bg-secondary-container text-on-secondary-container font-semibold"
                    : "text-ink-inactive hover:text-ink"
                }`}
              >
                {active ? <Check size={14} strokeWidth={2.5} aria-hidden="true" className="hidden sm:inline shrink-0" /> : null}
                <span className="sm:hidden">{item.short}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty prompt if zero workouts and zero targets */}
      {!hasAnyData ? (
        <div className="mt-8 m3-card px-6 py-12 text-center">
          <h2 className="type-title text-ink">No training history yet</h2>
          <p className="type-body-sm text-ink-muted mt-1.5 max-w-[440px] mx-auto">
            Save one workout with weight and reps, or import a local backup or Google Drive file, to calculate next-session weights and charts.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
            <button
              type="button"
              onClick={handleLoadDemo}
              className="h-[44px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition-colors"
            >
              <ListPlus size={16} strokeWidth={1.8} aria-hidden="true" />
              Load demo workouts
            </button>
            <button
              type="button"
              onClick={() => navigate("/log")}
              className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-button-link inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition-colors"
            >
              Log a session
            </button>
          </div>
        </div>
      ) : null}

      {/* TAB 0: NEXT TARGETS */}
      {tab === "targets" && hasAnyData ? (
        <section className="mt-7 space-y-5" aria-label="Next workout weight targets">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="type-mono text-ink-eyebrow">{syncLabel}</p>
              <p className="type-body-sm text-ink-muted mt-0.5">
                Auto-selects Linear, Double Progression, or Top-Set RIR per lift and excludes warm-ups. Rules sync across local JSON and Google Drive.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStartFromTargets}
                disabled={actionableTargets.length === 0}
                className="h-[44px] px-5 m3-fab bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <Play size={14} strokeWidth={2.2} aria-hidden="true" />
                {selectedForSession.length > 0
                  ? `Start with ${selectedForSession.length} selected`
                  : "Start session with targets"}
              </button>
              <button
                type="button"
                onClick={handleExportVault}
                className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-110 active:brightness-95 type-tab inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download size={14} strokeWidth={1.8} aria-hidden="true" />
                Export vault
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {allTargets.map((rec) => {
              const badge = targetBadge(rec.action, rec.deltaWeight, unit);
              const isSelected = selectedForSession.includes(rec.exerciseName);
              const isEditing = editingRuleName === rec.exerciseName;
              const saved = targetMap.get(normalizeExerciseKey(rec.exerciseName));

              return (
                <article key={rec.exerciseName} className="m3-card p-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {rec.recommendedWeight !== null ? (
                          <button
                            type="button"
                            onClick={() => toggleSessionSelection(rec.exerciseName)}
                            aria-pressed={isSelected}
                            aria-label={`Include ${rec.exerciseName} in next session`}
                            className={cn(
                              "h-[44px] min-w-[44px] px-3 rounded-[14px] type-tab inline-flex items-center justify-center gap-1 transition-colors active:brightness-95",
                              isSelected
                                ? "bg-primary text-on-primary font-semibold"
                                : "bg-surface-low text-ink-soft hover:text-ink hover:bg-surface-highest"
                            )}
                          >
                            {isSelected ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
                            {isSelected ? "Picked" : "Pick"}
                          </button>
                        ) : null}
                        <h2 className="type-title text-ink">{rec.exerciseName}</h2>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 h-[26px] px-2.5 rounded-[10px] type-key tabular-nums",
                            badge.className
                          )}
                        >
                          <badge.Icon size={13} strokeWidth={2} aria-hidden="true" />
                          {badge.label}
                        </span>
                        <span className="inline-flex items-center h-[26px] px-2.5 rounded-[10px] bg-secondary-container text-on-secondary-container type-key">
                          {formatProgressionModelLabel(rec.selectedModel, rec.requestedModel)}
                        </span>
                      </div>

                      <p className="type-body-sm text-ink-muted">{rec.reason}</p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-key text-ink-subtle tabular-nums">
                        {rec.lastSetsSummary ? (
                          <span>
                            Last ({rec.lastDate}): {rec.lastSetsSummary}
                            {rec.lastAvgRir !== null ? ` · RIR ${rec.lastAvgRir}` : ""}
                            {rec.excludedWarmupCount > 0
                              ? ` · ${rec.excludedWarmupCount} warm-up excluded`
                              : ""}
                          </span>
                        ) : (
                          <span>No logged session yet</span>
                        )}
                        <span>
                          Range: {rec.targetRepsMin} to {rec.targetRepsMax} reps · step{" "}
                          {rec.increment} {unit}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                      <div className="text-left md:text-right tabular-nums">
                        {rec.recommendedWeight !== null ? (
                          <>
                            <p className="type-heading-md text-accent-text">
                              {rec.recommendedWeight}
                              <span className="type-body-sm text-ink-muted ml-1">{unit}</span>
                            </p>
                            <p className="type-key text-ink-muted">
                              {rec.suggestedReps} reps · RIR {rec.targetRir}
                            </p>
                          </>
                        ) : (
                          <p className="type-body-sm text-ink-muted">Pending first log</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openRuleEditor(rec)}
                        aria-expanded={isEditing}
                        className={cn(
                          "h-[44px] px-4 rounded-full type-tab inline-flex items-center gap-1.5 transition-colors whitespace-nowrap active:brightness-95",
                          isEditing
                            ? "bg-primary-container text-on-primary-container font-semibold"
                            : "bg-surface-low text-ink-soft hover:text-ink hover:bg-surface-highest"
                        )}
                      >
                        <SlidersHorizontal size={14} aria-hidden="true" />
                        Rule
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveRule(e, rec.exerciseName)}
                      className="pt-4 border-t border-hairline space-y-3"
                    >
                      <p className="type-key text-ink-muted">{rec.modelReason}</p>

                      <div className="space-y-1.5">
                        <span className="type-key text-ink-muted block">Progression model</span>
                        <div className="flex flex-wrap gap-1.5">
                          {MODEL_OPTIONS.map((opt) => {
                            const active = ruleModel === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setRuleModel(opt.id)}
                                aria-pressed={active}
                                className={cn(
                                  "h-[44px] px-3.5 rounded-full type-tab transition-colors",
                                  active
                                    ? "bg-primary text-on-primary font-semibold"
                                    : "bg-surface-low text-ink-inactive hover:text-ink hover:bg-surface-highest"
                                )}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <label className="space-y-1">
                          <span className="type-key text-ink-muted block">Step ({unit})</span>
                          <input
                            type="number"
                            step="0.25"
                            min={0.25}
                            value={ruleStep}
                            onChange={(e) => setRuleStep(e.target.value)}
                            className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="type-key text-ink-muted block">Min reps</span>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={ruleMin}
                            onChange={(e) => setRuleMin(e.target.value)}
                            className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="type-key text-ink-muted block">Max reps</span>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={ruleMax}
                            onChange={(e) => setRuleMax(e.target.value)}
                            className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="type-key text-ink-muted block">Target RIR</span>
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            max={5}
                            value={ruleRir}
                            onChange={(e) => setRuleRir(e.target.value)}
                            className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums"
                          />
                        </label>
                        <label className="space-y-1 col-span-2 sm:col-span-1">
                          <span className="type-key text-ink-muted block">Pin weight ({unit})</span>
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            placeholder="Auto"
                            value={ruleManual}
                            onChange={(e) => setRuleManual(e.target.value)}
                            className="w-full h-[44px] px-3 rounded-[14px] border border-key-border bg-surface-low type-body-sm text-ink tabular-nums placeholder:text-ink-muted"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-tab hover:brightness-110 active:brightness-95 transition-colors"
                        >
                          Save rule
                        </button>
                        {saved ? (
                          <button
                            type="button"
                            onClick={() => {
                              removeExerciseTarget(rec.exerciseName);
                              setEditingRuleName(null);
                              toast({
                                title: "Rule reset",
                                description: `${rec.exerciseName} now uses automatic defaults.`,
                              });
                            }}
                            className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 active:brightness-95 transition-colors"
                          >
                            Reset rule
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setEditingRuleName(null)}
                          className="h-[44px] px-4 rounded-full bg-surface-low text-ink-soft hover:text-ink type-tab transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* TAB 1: STRENGTH PROGRESS */}
      {tab === "strength" && hasAnyData ? (
        <section className="mt-8 space-y-5">
          {allExercises.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {allExercises.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedExercise(name)}
                  className={`h-[44px] sm:h-[40px] px-4 rounded-full border type-tab transition-colors active:brightness-95 ${
                    activeExerciseName === name
                      ? "bg-primary text-on-primary border-primary"
                      : "border-key-border bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : null}

          <div className="m3-card p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <div>
                <p className="type-mono text-ink-eyebrow">Brzycki estimate &amp; top weight</p>
                <h2 className="type-title text-ink mt-1">
                  {activeExerciseName
                    ? `${activeExerciseName}: estimated 1RM and top weight by session`
                    : "Select an exercise to inspect strength by session"}
                </h2>
              </div>
              <span className="type-key text-ink-muted tabular-nums">
                {progressPoints.length} session{progressPoints.length === 1 ? "" : "s"}
              </span>
            </div>

            {progressPoints.length >= 1 ? (
              <>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={progressPoints}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={chartColors.grid}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: chartColors.tick, fontSize: 12 }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: chartColors.tick, fontSize: 12 }}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 16,
                          border: `1px solid ${chartColors.tooltipBorder}`,
                          background: chartColors.tooltipBg,
                          color: chartColors.tooltipText,
                          fontSize: 13,
                        }}
                        formatter={(val: number, name: string) => [
                          `${val} ${unit}`,
                          name === "e1rm" ? "Est. 1RM" : "Top weight",
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="e1rm"
                        stroke={chartColors.primary}
                        strokeWidth={2.5}
                        isAnimationActive={false}
                        dot={{ r: 4.5, fill: chartColors.primary, strokeWidth: 0 }}
                        activeDot={{ r: 6.5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="topWeight"
                        stroke={chartColors.secondary}
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        isAnimationActive={false}
                        dot={{ r: 3.5, fill: chartColors.secondary, strokeWidth: 0 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-5 border-t border-hairline divide-y divide-hairline">
                  {[...progressPoints].reverse().map((pt) => (
                    <div
                      key={pt.workoutId}
                      className="py-3 flex items-center justify-between gap-3 type-body-sm"
                    >
                      <div className="min-w-0">
                        <p className="text-ink font-medium truncate">{pt.workoutName}</p>
                        <p className="type-key text-ink-muted tabular-nums mt-0.5">
                          {pt.date} · Best set: {pt.bestSetLabel} {unit}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-accent-text font-medium">{pt.e1rm} {unit}</p>
                        <p className="type-key text-ink-muted">
                          Vol {pt.totalVolume.toLocaleString()} {unit}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="type-body-sm text-ink-muted py-12 text-center">
                Save at least one workout containing {activeExerciseName || "this exercise"} with weight and reps to chart progress.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 2: VOLUME ANALYSIS */}
      {tab === "volume" && hasAnyData ? (
        <section className="mt-8 space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="type-title text-ink">
              Total tonnage lifted per exercise ({unit})
            </h2>
            <div className="inline-flex rounded-full bg-track border border-hairline p-1">
              <button
                type="button"
                onClick={() => setVolumeScope("active")}
                className={`h-[44px] sm:h-[38px] px-4 rounded-full type-tab transition-colors active:brightness-95 ${
                  volumeScope === "active"
                    ? "bg-primary-container text-on-primary-container font-semibold"
                    : "text-ink-inactive hover:text-ink"
                }`}
              >
                Active session
              </button>
              <button
                type="button"
                onClick={() => setVolumeScope("all")}
                className={`h-[44px] sm:h-[38px] px-4 rounded-full type-tab transition-colors active:brightness-95 ${
                  volumeScope === "all"
                    ? "bg-primary-container text-on-primary-container font-semibold"
                    : "text-ink-inactive hover:text-ink"
                }`}
              >
                All sessions
              </button>
            </div>
          </div>

          <div className="m3-card p-5 sm:p-6">
            {volumeData.length > 0 ? (
              <>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={volumeData.slice(0, 8)}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={chartColors.grid}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="exerciseName"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: chartColors.tick, fontSize: 12 }}
                        tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: chartColors.tick, fontSize: 12 }}
                      />
                      <Tooltip
                        cursor={{ fill: chartColors.cursor }}
                        contentStyle={{
                          borderRadius: 16,
                          border: `1px solid ${chartColors.tooltipBorder}`,
                          background: chartColors.tooltipBg,
                          color: chartColors.tooltipText,
                          fontSize: 13,
                        }}
                        formatter={(val: number) => [`${val.toLocaleString()} ${unit}`, "Volume"]}
                      />
                      <Bar
                        dataKey="totalVolume"
                        fill={chartColors.bar}
                        radius={[10, 10, 2, 2]}
                        maxBarSize={52}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-5 border-t border-hairline divide-y divide-hairline">
                  {volumeData.map((item) => (
                    <div
                      key={item.exerciseName}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <span className="type-body text-ink font-medium truncate">
                        {item.exerciseName}
                      </span>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="type-subtitle text-ink">
                          {item.totalVolume.toLocaleString()} {unit}
                        </p>
                        <p className="type-key text-ink-muted">
                          {item.setCount} sets x {item.totalReps} reps
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="type-body-sm text-ink-muted py-12 text-center">
                Add weight and reps to your exercises to see volume analysis.
              </p>
            )}
          </div>

          <div className="m3-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="type-title text-ink">Working sets by muscle group</h2>
                <p className="type-body-sm text-ink-muted mt-0.5 tabular-nums">
                  {muscleVolume.totalWorkingSets} working set
                  {muscleVolume.totalWorkingSets === 1 ? "" : "s"} across{" "}
                  {muscleVolume.activeWorkoutsCount} session
                  {muscleVolume.activeWorkoutsCount === 1 ? "" : "s"}
                  {muscleWindowDays === 7 ? " · 10–20 sets/wk typical target" : ""}
                </p>
              </div>
              <div className="inline-flex rounded-full bg-track border border-hairline p-1">
                <button
                  type="button"
                  onClick={() => setMuscleWindowDays(7)}
                  aria-pressed={muscleWindowDays === 7}
                  className={`h-[44px] sm:h-[38px] px-4 rounded-full type-tab transition-colors active:brightness-95 ${
                    muscleWindowDays === 7
                      ? "bg-primary-container text-on-primary-container font-semibold"
                      : "text-ink-inactive hover:text-ink"
                  }`}
                >
                  7 days
                </button>
                <button
                  type="button"
                  onClick={() => setMuscleWindowDays(30)}
                  aria-pressed={muscleWindowDays === 30}
                  className={`h-[44px] sm:h-[38px] px-4 rounded-full type-tab transition-colors active:brightness-95 ${
                    muscleWindowDays === 30
                      ? "bg-primary-container text-on-primary-container font-semibold"
                      : "text-ink-inactive hover:text-ink"
                  }`}
                >
                  30 days
                </button>
              </div>
            </div>

            {muscleVolume.rows.length > 0 ? (
              <div className="space-y-3.5 pt-1">
                {(() => {
                  const maxSets = Math.max(...muscleVolume.rows.map((r) => r.workingSets), 1);
                  return muscleVolume.rows.map((row) => (
                    <div key={row.category} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="type-tab font-semibold text-ink">{row.label}</span>
                        <span className="type-key text-ink-muted tabular-nums whitespace-nowrap">
                          {row.workingSets} set{row.workingSets === 1 ? "" : "s"} · {row.totalReps} reps
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-surface-highest overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                          style={{ width: `${Math.round((row.workingSets / maxSets) * 100)}%` }}
                        />
                      </div>
                      <p className="text-[12px] text-ink-subtle truncate">
                        {row.exercises.join(", ")}
                      </p>
                    </div>
                  ));
                })()}
              </div>
            ) : (
              <p className="type-body-sm text-ink-muted py-6 text-center">
                No working sets logged in the last {muscleWindowDays} days.
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 3: ONE-REP MAX */}
      {tab === "1rm" && hasAnyData ? (
        <section className="mt-8 space-y-3">
          {oneRmRows.length > 0 ? (
            oneRmRows.map((row) => {
              const isOpen = expanded1RM === row.name;
              const pctTable = calculateOneRepMaxPercentages(row.e1rm);
              return (
                <div
                  key={row.name}
                  className="rounded-[20px] border border-hairline bg-track overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpanded1RM(isOpen ? null : row.name)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[64px] px-5 py-4 flex items-center justify-between gap-4 hover:bg-toggle transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <p className="type-title text-ink truncate">{row.name}</p>
                      <p className="type-mono text-ink-muted mt-0.5 tabular-nums">
                        Brzycki estimate · <span className="whitespace-nowrap">{row.source}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="type-heading-md text-accent-text tabular-nums">
                        {row.e1rm.toFixed(1)}
                        <span className="type-body-sm text-ink-muted ml-1">{unit}</span>
                      </span>
                      {isOpen ? (
                        <ChevronUp size={18} className="text-ink-inactive" aria-hidden="true" />
                      ) : (
                        <ChevronDown size={18} className="text-ink-inactive" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="px-5 pb-5 pt-3 border-t border-hairline bg-surface-low">
                      <p className="type-mono text-ink-eyebrow mb-3">Training load percentages</p>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {pctTable.map((entry) => (
                          <div
                            key={entry.pct}
                            className="rounded-[14px] bg-track px-3 py-2.5 text-center"
                          >
                            <p className="type-mono text-ink-muted">{entry.pct}%</p>
                            <p className="type-subtitle text-ink tabular-nums mt-0.5">
                              {entry.weight}
                              <span className="text-xs text-ink-muted ml-0.5">{unit}</span>
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          ) : (
            <div className="m3-card px-6 py-12 text-center">
              <p className="type-body-sm text-ink-muted">
                Log exercises with weight and reps to estimate your 1RM and percentage load chart.
              </p>
            </div>
          )}
        </section>
      ) : null}

      <BottomActionBar
        title="Progress & targets"
        subline={`${prs.totalWorkouts} sessions · ${actionableTargets.length} target loads`}
        ghostLabel="Export vault"
        ghostIcon={<Download size={15} strokeWidth={1.7} aria-hidden="true" />}
        onGhost={handleExportVault}
        primaryLabel="Open log"
        primaryIcon={<Dumbbell size={15} strokeWidth={1.8} aria-hidden="true" />}
        onPrimary={() => navigate("/log")}
      />
    </div>
  );
}
