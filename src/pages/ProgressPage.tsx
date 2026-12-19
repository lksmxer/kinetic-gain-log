import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { ChevronDown, ChevronUp, Download, Dumbbell, Sparkles } from "lucide-react";
import { useWorkoutStore } from "@/lib/store";
import { useTheme } from "@/hooks/use-theme";
import {
  aggregateVolumeAcrossWorkouts,
  calculateOneRepMax,
  calculateOneRepMaxPercentages,
  calculatePersonalRecords,
  calculateStrengthProgress,
  calculateVolumeByExercise,
  getUniqueExerciseNames,
} from "@/utils/workoutCalculations";
import { SectionHeader } from "@/components/SectionHeader";
import { MetricCard } from "@/components/MetricCard";
import { BottomActionBar } from "@/components/BottomActionBar";
import { useToast } from "@/hooks/use-toast";

type ProgressTab = "strength" | "volume" | "1rm";
type VolumeScope = "active" | "all";

export default function ProgressPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { theme } = useTheme();
  const { workouts, activeDraft, settings, loadDemoData } = useWorkoutStore();

  const [tab, setTab] = useState<ProgressTab>("strength");
  const [volumeScope, setVolumeScope] = useState<VolumeScope>("all");
  const [selectedExercise, setSelectedExercise] = useState<string>("");
  const [expanded1RM, setExpanded1RM] = useState<string | null>(null);

  const unit = settings.unit;
  const isDark = theme === "dark";

  const chartColors = {
    primary: isDark ? "#c084fc" : "#6d28d9",
    bar: isDark ? "#9333ea" : "#7c3aed",
    secondary: isDark ? "#818cf8" : "#a855f7",
    grid: isDark ? "rgba(196,181,253,0.10)" : "rgba(109,40,217,0.10)",
    tick: isDark ? "#aca3c4" : "#5c5275",
    tooltipBg: isDark ? "#151122" : "#ffffff",
    tooltipBorder: isDark ? "rgba(192,132,252,0.28)" : "rgba(109,40,217,0.22)",
    tooltipText: isDark ? "#f8f7fc" : "#120d1d",
    cursor: isDark ? "rgba(124,58,237,0.14)" : "rgba(109,40,217,0.06)",
  };

  const allExercises = useMemo(() => {
    const combined = activeDraft.exercises.length > 0 ? [activeDraft, ...workouts] : workouts;
    return getUniqueExerciseNames(combined);
  }, [workouts, activeDraft]);

  const activeExerciseName =
    selectedExercise && allExercises.includes(selectedExercise)
      ? selectedExercise
      : allExercises[0] ?? "";

  const prs = useMemo(() => calculatePersonalRecords(workouts), [workouts]);

  const progressPoints = useMemo(
    () => (activeExerciseName ? calculateStrengthProgress(workouts, activeExerciseName) : []),
    [workouts, activeExerciseName]
  );

  const volumeData = useMemo(() => {
    if (volumeScope === "active") {
      return calculateVolumeByExercise(activeDraft).filter((v) => v.totalVolume > 0);
    }
    return aggregateVolumeAcrossWorkouts(workouts).filter((v) => v.totalVolume > 0);
  }, [volumeScope, activeDraft, workouts]);

  const oneRmRows = useMemo(() => {
    const byName = new Map<string, { name: string; e1rm: number; source: string }>();
    for (const workout of workouts) {
      for (const ex of workout.exercises) {
        const name = ex.name.trim();
        if (!name) continue;
        const val = calculateOneRepMax(ex);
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
      const val = calculateOneRepMax(ex);
      if (!val) continue;
      const key = name.toLowerCase();
      const existing = byName.get(key);
      if (!existing || val > existing.e1rm) {
        byName.set(key, { name, e1rm: Math.round(val * 10) / 10, source: "Active session" });
      }
    }
    return Array.from(byName.values()).sort((a, b) => b.e1rm - a.e1rm);
  }, [workouts, activeDraft]);

  const handleLoadDemo = () => {
    loadDemoData();
    toast({
      title: "Demo data loaded",
      description: "6 progressive sessions added so you can explore charts.",
    });
  };

  return (
    <div className="max-w-[1069px] mx-auto px-4 sm:px-8 pt-8 sm:pt-14 pb-[184px] md:pb-[138px]">
      <SectionHeader
        eyebrow="Progress"
        title="Measure what moves."
        intro="Track estimated 1RM trends, exercise volume, and all-time personal records from your local log."
      />

      {/* All-time PR Metrics */}
      <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard
          label="Best est. 1RM"
          value={prs.bestE1rm}
          decimals={1}
          unit={unit}
          tone={prs.bestE1rm > 0 ? "accent" : "default"}
          sub={prs.bestE1rmExercise ?? "No logged sets"}
        />
        <MetricCard
          label="Heaviest set"
          value={prs.heaviestWeight}
          decimals={1}
          unit={unit}
          sub={prs.heaviestExercise ?? "—"}
        />
        <MetricCard
          label="Total volume"
          value={prs.totalVolume}
          decimals={0}
          unit={unit}
          sub={`${prs.totalSets} sets logged`}
        />
        <MetricCard
          label="Sessions"
          value={prs.totalWorkouts}
          decimals={0}
          sub={allExercises.length > 0 ? `${allExercises.length} tracked lifts` : "Start logging"}
        />
      </div>

      {/* Centered M3 Segmented Pill Track */}
      <div className="mt-8 flex justify-center">
        <div
          role="tablist"
          aria-label="Progress views"
          className="inline-flex items-center gap-1 rounded-full bg-track border border-hairline p-1 max-w-full"
        >
          {(
            [
              { id: "strength", label: "Strength Progress", short: "Strength" },
              { id: "volume", label: "Volume Analysis", short: "Volume" },
              { id: "1rm", label: "One-Rep Max", short: "1RM" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`shrink-0 h-[42px] sm:h-[38px] px-4 rounded-full type-tab transition-colors whitespace-nowrap ${
                tab === item.id
                  ? "bg-primary-container text-on-primary-container font-semibold"
                  : "text-ink-inactive hover:text-ink"
              }`}
            >
              <span className="sm:hidden">{item.short}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Empty prompt if zero workouts */}
      {workouts.length === 0 && activeDraft.exercises.length === 0 ? (
        <div className="mt-8 m3-card px-6 py-12 text-center">
          <h2 className="type-title text-ink">Not enough data to display progress yet</h2>
          <p className="type-body-sm text-ink-muted mt-1.5 max-w-[420px] mx-auto">
            Save a couple of sessions or load sample workouts to preview your strength curves and volume breakdown.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
            <button
              type="button"
              onClick={handleLoadDemo}
              className="h-[44px] px-6 rounded-full bg-primary text-on-primary type-button inline-flex items-center gap-2 hover:brightness-110 transition"
            >
              <Sparkles size={15} strokeWidth={1.7} aria-hidden="true" />
              Load demo workouts
            </button>
            <button
              type="button"
              onClick={() => navigate("/log")}
              className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-button-link inline-flex items-center gap-2 hover:brightness-110 transition"
            >
              Log a session
            </button>
          </div>
        </div>
      ) : null}

      {/* TAB 1: STRENGTH PROGRESS */}
      {tab === "strength" && (workouts.length > 0 || activeDraft.exercises.length > 0) ? (
        <section className="mt-8 space-y-5">
          {allExercises.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {allExercises.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedExercise(name)}
                  className={`h-[40px] sm:h-[36px] px-4 rounded-full border type-tab transition-colors ${
                    activeExerciseName === name
                      ? "bg-primary text-on-primary border-primary"
                      : "border-hairline bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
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
                <p className="type-mono text-ink-eyebrow">Estimated 1RM &amp; top weight</p>
                <h2 className="type-title text-ink mt-1">
                  {activeExerciseName || "Select an exercise"}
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
      {tab === "volume" && (workouts.length > 0 || activeDraft.exercises.length > 0) ? (
        <section className="mt-8 space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="type-mono text-ink-eyebrow">Total tonnage ({unit})</p>
            <div className="inline-flex rounded-full bg-track border border-hairline p-1">
              <button
                type="button"
                onClick={() => setVolumeScope("active")}
                className={`h-[32px] px-3.5 rounded-full type-tab transition-colors ${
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
                className={`h-[32px] px-3.5 rounded-full type-tab transition-colors ${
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
                          {item.setCount} sets × {item.totalReps} reps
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
        </section>
      ) : null}

      {/* TAB 3: ONE-REP MAX */}
      {tab === "1rm" && (workouts.length > 0 || activeDraft.exercises.length > 0) ? (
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
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-toggle transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <p className="type-title text-ink truncate">{row.name}</p>
                      <p className="type-mono text-ink-muted mt-0.5 tabular-nums">
                        Brzycki estimate · {row.source}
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
                            className="rounded-[16px] border border-hairline bg-track px-3 py-2.5 text-center"
                          >
                            <p className="type-mono text-ink-muted tabular-nums">{entry.pct}%</p>
                            <p className="type-subtitle text-ink tabular-nums mt-0.5">
                              {entry.weight}
                              <span className="type-key text-ink-muted ml-0.5">{unit}</span>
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
            <div className="m3-card p-10 text-center">
              <p className="type-body-sm text-ink-muted">
                Log exercises with weight and reps to calculate estimated 1RM values.
              </p>
            </div>
          )}
        </section>
      ) : null}

      <BottomActionBar
        title="Progress & PRs"
        subline={`${prs.totalWorkouts} workout${prs.totalWorkouts === 1 ? "" : "s"} · ${prs.totalVolume.toLocaleString()} ${unit} total volume`}
        ghostLabel="Export data"
        ghostIcon={<Download size={16} strokeWidth={1.7} aria-hidden="true" />}
        onGhost={() => navigate("/settings")}
        primaryLabel="Log a workout"
        primaryIcon={<Dumbbell size={16} strokeWidth={1.8} aria-hidden="true" />}
        onPrimary={() => navigate("/log")}
      />
    </div>
  );
}
