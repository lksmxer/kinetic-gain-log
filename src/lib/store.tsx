import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createId } from "@/lib/utils";
import { format } from "date-fns";
import {
  AppSettings,
  appSettingsSchema,
  DeletedRecord,
  deletedRecordSchema,
  ExerciseTarget,
  exerciseTargetSchema,
  KineticVault,
  pickSyncableSettings,
  Workout,
  workoutSchema,
} from "@/models/workout";
import { buildDemoWorkouts } from "@/lib/demoData";
import { syncAppFavicon } from "@/lib/favicon";
import { mergeVaults } from "@/lib/syncMerge";
import { normalizeExerciseKey } from "@/utils/progressionEngine";
import { toast } from "@/hooks/use-toast";
import {
  EXERCISE_CATEGORY_LABELS,
  type ExerciseCategory,
  type ExerciseLibraryEntry,
} from "@/data/exerciseCategories";
import { z } from "zod";

const STORAGE_KEY = "kinetic-gain-log-v2";

const exerciseCategorySchema = z.enum(
  Object.keys(EXERCISE_CATEGORY_LABELS) as [ExerciseCategory, ...ExerciseCategory[]]
);

const customExerciseSchema = z.object({
  name: z.string(),
  category: exerciseCategorySchema,
});

interface PersistedState {
  workouts: Workout[];
  activeDraft: Workout;
  deleted: DeletedRecord[];
  exerciseTargets: ExerciseTarget[];
  customExercises: ExerciseLibraryEntry[];
  settings: AppSettings;
}

const persistedSchema = z.object({
  workouts: z.array(workoutSchema).default([]),
  activeDraft: workoutSchema.optional(),
  deleted: z.array(deletedRecordSchema).default([]),
  exerciseTargets: z.array(exerciseTargetSchema).default([]),
  customExercises: z.array(customExerciseSchema).default([]),
  settings: appSettingsSchema.partial().optional(),
});

const DEFAULT_SETTINGS: AppSettings = {
  unit: "kg",
  autoSync: true,
  driveClientId: undefined,
  defaultRestSeconds: 90,
  autoStartTimer: false,
  timerSound: true,
  timerHaptics: true,
  warmupRounding: 5,
  progressionIncrement: undefined,
  defaultRepRangeMin: 5,
  defaultRepRangeMax: 8,
  defaultTargetRir: 2,
  effortScale: "rir",
  accentTheme: "purple",
  useSmartLiftPresets: true,
};

export function createBlankWorkout(unit: AppSettings["unit"] = "kg", name: string = "New Workout"): Workout {
  return {
    id: createId(),
    date: format(new Date(), "yyyy-MM-dd"),
    name,
    exercises: [],
    notes: "",
    unit,
    updatedAt: new Date().toISOString(),
  };
}

function cloneWorkoutForRepeat(source: Workout, unit: AppSettings["unit"]): Workout {
  return {
    id: createId(),
    date: format(new Date(), "yyyy-MM-dd"),
    name: source.name,
    notes: "",
    unit: source.unit ?? unit,
    updatedAt: new Date().toISOString(),
    exercises: source.exercises.map((exercise) => ({
      id: createId(),
      name: exercise.name,
      notes: exercise.notes,
      sets: exercise.sets.map((set) => ({
        id: createId(),
        weight: set.weight,
        reps: set.reps,
        rir: set.rir,
        rpe: set.rpe,
        isWarmup: set.isWarmup,
        completed: false,
      })),
    })),
  };
}

function sortWorkouts(list: Workout[]): Workout[] {
  return [...list].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
  });
}

function loadInitialState(): PersistedState {
  if (typeof window === "undefined") {
    return {
      workouts: [],
      activeDraft: createBlankWorkout("kg"),
      deleted: [],
      exerciseTargets: [],
      customExercises: [],
      settings: DEFAULT_SETTINGS,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        workouts: [],
        activeDraft: createBlankWorkout("kg"),
        deleted: [],
        exerciseTargets: [],
        customExercises: [],
        settings: DEFAULT_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw);
    const result = persistedSchema.safeParse(parsed);
    if (!result.success) {
      return {
        workouts: [],
        activeDraft: createBlankWorkout("kg"),
        deleted: [],
        exerciseTargets: [],
        customExercises: [],
        settings: DEFAULT_SETTINGS,
      };
    }
    const settings: AppSettings = {
      unit: result.data.settings?.unit ?? DEFAULT_SETTINGS.unit,
      autoSync: result.data.settings?.autoSync ?? DEFAULT_SETTINGS.autoSync,
      driveClientId: result.data.settings?.driveClientId,
      defaultRestSeconds: result.data.settings?.defaultRestSeconds ?? DEFAULT_SETTINGS.defaultRestSeconds,
      autoStartTimer: result.data.settings?.autoStartTimer ?? DEFAULT_SETTINGS.autoStartTimer,
      timerSound: result.data.settings?.timerSound ?? DEFAULT_SETTINGS.timerSound,
      timerHaptics: result.data.settings?.timerHaptics ?? DEFAULT_SETTINGS.timerHaptics,
      warmupRounding: result.data.settings?.warmupRounding ?? DEFAULT_SETTINGS.warmupRounding,
      progressionIncrement: result.data.settings?.progressionIncrement,
      defaultRepRangeMin: result.data.settings?.defaultRepRangeMin ?? DEFAULT_SETTINGS.defaultRepRangeMin,
      defaultRepRangeMax: result.data.settings?.defaultRepRangeMax ?? DEFAULT_SETTINGS.defaultRepRangeMax,
      defaultTargetRir: result.data.settings?.defaultTargetRir ?? DEFAULT_SETTINGS.defaultTargetRir,
      effortScale: result.data.settings?.effortScale ?? DEFAULT_SETTINGS.effortScale,
      accentTheme: result.data.settings?.accentTheme ?? DEFAULT_SETTINGS.accentTheme,
      useSmartLiftPresets:
        result.data.settings?.useSmartLiftPresets ?? DEFAULT_SETTINGS.useSmartLiftPresets,
      settingsUpdatedAt: result.data.settings?.settingsUpdatedAt,
    };
    return {
      workouts: sortWorkouts(result.data.workouts),
      activeDraft: result.data.activeDraft ?? createBlankWorkout(settings.unit),
      deleted: result.data.deleted,
      exerciseTargets: result.data.exerciseTargets ?? [],
      customExercises: result.data.customExercises ?? [],
      settings,
    };
  } catch {
    return {
      workouts: [],
      activeDraft: createBlankWorkout("kg"),
      deleted: [],
      exerciseTargets: [],
      customExercises: [],
      settings: DEFAULT_SETTINGS,
    };
  }
}

export interface TargetSessionSeed {
  exerciseName: string;
  weight: number;
  reps: number;
  rir: number;
}

interface WorkoutStoreContextValue {
  workouts: Workout[];
  activeDraft: Workout;
  deleted: DeletedRecord[];
  exerciseTargets: ExerciseTarget[];
  customExercises: ExerciseLibraryEntry[];
  settings: AppSettings;
  syncRevision: number;
  setActiveDraft: React.Dispatch<React.SetStateAction<Workout>>;
  saveActiveWorkout: () => Workout;
  startNewWorkout: () => void;
  repeatLastWorkout: () => Workout | null;
  repeatWorkout: (workout: Workout) => void;
  loadWorkoutIntoDraft: (workout: Workout) => void;
  duplicateWorkout: (workout: Workout) => Workout;
  deleteWorkout: (id: string) => void;
  toggleWorkoutTemplate: (id: string) => void;
  importSingleWorkout: (workout: Workout, mode: "open" | "save") => void;
  applyVaultImport: (vault: KineticVault, mode: "merge" | "replace") => void;
  applySyncedVault: (vault: KineticVault) => void;
  upsertExerciseTarget: (target: Omit<ExerciseTarget, "updatedAt">) => void;
  removeExerciseTarget: (exerciseName: string) => void;
  addCustomExercise: (name: string, category?: ExerciseCategory) => void;
  removeCustomExercise: (name: string) => void;
  startWorkoutFromTargets: (items: TargetSessionSeed[], title?: string) => void;
  loadDemoData: () => void;
  clearAllData: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  exportVault: () => KineticVault;
}

const WorkoutStoreContext = createContext<WorkoutStoreContextValue | undefined>(undefined);

export const WorkoutStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  // Incremented only on mutations that should trigger optional Drive auto-sync.
  const [syncRevision, setSyncRevision] = useState(0);
  const storageWarnedRef = useRef(false);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const dirtyStorageRef = useRef(false);
  const persistTimerRef = useRef<number | null>(null);

  const flushPersist = useCallback(() => {
    if (typeof window === "undefined" || !dirtyStorageRef.current) return;
    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    dirtyStorageRef.current = false;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
    } catch {
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true;
        toast({
          title: "Could not save locally",
          description: "Device storage is full or blocked. Export a JSON backup to avoid losing sets.",
          variant: "destructive",
        });
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    dirtyStorageRef.current = true;
    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
    }
    persistTimerRef.current = window.setTimeout(flushPersist, 250);
  }, [state, flushPersist]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushPersist();
    };
    window.addEventListener("pagehide", flushPersist);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flushPersist);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flushPersist();
    };
  }, [flushPersist]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = window.document.documentElement;
    const accent = state.settings.accentTheme ?? "purple";
    root.dataset.accent = accent;
    const isDark = root.classList.contains("dark");
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const darkCanvas: Record<string, string> = {
        purple: "#141218",
        blue: "#111318",
        sage: "#11140f",
        terracotta: "#1a110f",
      };
      const lightCanvas: Record<string, string> = {
        purple: "#fef7ff",
        blue: "#f9f9ff",
        sage: "#f7fbf1",
        terracotta: "#fff8f6",
      };
      metaTheme.setAttribute(
        "content",
        isDark ? darkCanvas[accent] ?? "#141218" : lightCanvas[accent] ?? "#fef7ff"
      );
    }
    syncAppFavicon(accent, isDark ? "dark" : "light");
  }, [state.settings.accentTheme]);

  const bumpSync = useCallback(() => {
    setSyncRevision((r) => r + 1);
  }, []);

  const setActiveDraft: React.Dispatch<React.SetStateAction<Workout>> = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === "function" ? updater(prev.activeDraft) : updater;
      return {
        ...prev,
        activeDraft: {
          ...next,
          unit: next.unit ?? prev.settings.unit,
        },
      };
    });
  }, []);

  const saveActiveWorkout = useCallback((): Workout => {
    const stamped: Workout = {
      ...state.activeDraft,
      name: state.activeDraft.name.trim() || "Untitled Workout",
      unit: state.activeDraft.unit ?? state.settings.unit,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => {
      const exists = prev.workouts.some((w) => w.id === stamped.id);
      const nextWorkouts = exists
        ? prev.workouts.map((w) => (w.id === stamped.id ? stamped : w))
        : [stamped, ...prev.workouts];
      return {
        ...prev,
        workouts: sortWorkouts(nextWorkouts),
        activeDraft: stamped,
        deleted: prev.deleted.filter((d) => d.id !== stamped.id),
      };
    });
    bumpSync();
    return stamped;
  }, [state.activeDraft, state.settings.unit, bumpSync]);

  const startNewWorkout = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeDraft: createBlankWorkout(prev.settings.unit),
    }));
  }, []);

  const repeatWorkout = useCallback((workout: Workout) => {
    setState((prev) => ({
      ...prev,
      activeDraft: cloneWorkoutForRepeat(workout, prev.settings.unit),
    }));
  }, []);

  const repeatLastWorkout = useCallback((): Workout | null => {
    if (state.workouts.length === 0) return null;
    const repeated = cloneWorkoutForRepeat(state.workouts[0], state.settings.unit);
    setState((prev) => ({
      ...prev,
      activeDraft: repeated,
    }));
    return repeated;
  }, [state.workouts, state.settings.unit]);

  const loadWorkoutIntoDraft = useCallback((workout: Workout) => {
    setState((prev) => ({
      ...prev,
      activeDraft: {
        ...workout,
        unit: workout.unit ?? prev.settings.unit,
      },
    }));
  }, []);

  const duplicateWorkout = useCallback(
    (workout: Workout): Workout => {
      const copy: Workout = {
        ...cloneWorkoutForRepeat(workout, state.settings.unit),
        date: workout.date,
        name: `${workout.name} (Copy)`,
        notes: workout.notes,
      };
      setState((prev) => ({
        ...prev,
        workouts: sortWorkouts([copy, ...prev.workouts]),
      }));
      bumpSync();
      return copy;
    },
    [state.settings.unit, bumpSync]
  );

  const deleteWorkout = useCallback(
    (id: string) => {
      const deletedAt = new Date().toISOString();
      setState((prev) => {
        const nextWorkouts = prev.workouts.filter((w) => w.id !== id);
        const nextDeleted = [
          { id, deletedAt },
          ...prev.deleted.filter((d) => d.id !== id),
        ];
        return {
          ...prev,
          workouts: nextWorkouts,
          deleted: nextDeleted,
        };
      });
      bumpSync();
    },
    [bumpSync]
  );

  const toggleWorkoutTemplate = useCallback(
    (id: string) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) =>
          w.id === id ? { ...w, isTemplate: !w.isTemplate, updatedAt } : w
        ),
      }));
      bumpSync();
    },
    [bumpSync]
  );

  const importSingleWorkout = useCallback(
    (workout: Workout, mode: "open" | "save") => {
      const stamped: Workout = {
        ...workout,
        updatedAt: workout.updatedAt ?? new Date().toISOString(),
        unit: workout.unit ?? state.settings.unit,
      };
      if (mode === "open") {
        setState((prev) => ({
          ...prev,
          activeDraft: stamped,
        }));
        return;
      }
      setState((prev) => {
        const exists = prev.workouts.some((w) => w.id === stamped.id);
        const nextWorkouts = exists
          ? prev.workouts.map((w) => (w.id === stamped.id ? stamped : w))
          : [stamped, ...prev.workouts];
        return {
          ...prev,
          workouts: sortWorkouts(nextWorkouts),
          activeDraft: stamped,
          deleted: prev.deleted.filter((d) => d.id !== stamped.id),
        };
      });
      bumpSync();
    },
    [state.settings.unit, bumpSync]
  );

  const applyVaultImport = useCallback(
    (vault: KineticVault, mode: "merge" | "replace") => {
      setState((prev) => {
        if (mode === "replace") {
          return {
            ...prev,
            workouts: sortWorkouts(vault.workouts),
            deleted: vault.deleted ?? [],
            exerciseTargets: vault.exerciseTargets ?? [],
            settings: {
              ...prev.settings,
              unit: vault.settings?.unit ?? prev.settings.unit,
              defaultRestSeconds:
                vault.settings?.defaultRestSeconds ?? prev.settings.defaultRestSeconds,
              autoStartTimer: vault.settings?.autoStartTimer ?? prev.settings.autoStartTimer,
              timerSound: vault.settings?.timerSound ?? prev.settings.timerSound,
              timerHaptics: vault.settings?.timerHaptics ?? prev.settings.timerHaptics,
              warmupRounding: vault.settings?.warmupRounding ?? prev.settings.warmupRounding,
              progressionIncrement:
                vault.settings?.progressionIncrement ?? prev.settings.progressionIncrement,
              defaultRepRangeMin:
                vault.settings?.defaultRepRangeMin ?? prev.settings.defaultRepRangeMin,
              defaultRepRangeMax:
                vault.settings?.defaultRepRangeMax ?? prev.settings.defaultRepRangeMax,
              defaultTargetRir:
                vault.settings?.defaultTargetRir ?? prev.settings.defaultTargetRir,
              effortScale: vault.settings?.effortScale ?? prev.settings.effortScale,
              accentTheme: vault.settings?.accentTheme ?? prev.settings.accentTheme,
              useSmartLiftPresets:
                vault.settings?.useSmartLiftPresets ?? prev.settings.useSmartLiftPresets,
            },
          };
        }
        const merged = mergeVaults(
          {
            workouts: prev.workouts,
            deleted: prev.deleted,
            exerciseTargets: prev.exerciseTargets,
          },
          {
            workouts: vault.workouts,
            deleted: vault.deleted ?? [],
            exerciseTargets: vault.exerciseTargets ?? [],
          }
        );
        return {
          ...prev,
          workouts: merged.workouts,
          deleted: merged.deleted,
          exerciseTargets: merged.exerciseTargets,
        };
      });
      bumpSync();
    },
    [bumpSync]
  );

  const applySyncedVault = useCallback((vault: KineticVault) => {
    setState((prev) => {
      const remoteSettings = vault.settings;
      const remoteTs = remoteSettings?.settingsUpdatedAt ?? "";
      const localTs = prev.settings.settingsUpdatedAt ?? "";
      let nextSettings = prev.settings;
      if (remoteSettings && remoteTs > localTs) {
        nextSettings = { ...prev.settings, ...pickSyncableSettings(remoteSettings) };
      }
      const nextDraft =
        nextSettings.unit !== prev.settings.unit && prev.activeDraft.exercises.length === 0
          ? { ...prev.activeDraft, unit: nextSettings.unit }
          : prev.activeDraft;
      return {
        ...prev,
        workouts: sortWorkouts(vault.workouts),
        activeDraft: nextDraft,
        deleted: vault.deleted ?? [],
        exerciseTargets: vault.exerciseTargets ?? prev.exerciseTargets,
        settings: nextSettings,
      };
    });
  }, []);

  const upsertExerciseTarget = useCallback(
    (target: Omit<ExerciseTarget, "updatedAt">) => {
      const trimmed = target.exerciseName.trim();
      if (!trimmed) return;
      const key = normalizeExerciseKey(trimmed);
      const stamped: ExerciseTarget = {
        ...target,
        exerciseName: trimmed,
        repRangeMax: Math.max(target.repRangeMin, target.repRangeMax),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => {
        const filtered = prev.exerciseTargets.filter(
          (item) => normalizeExerciseKey(item.exerciseName) !== key
        );
        return {
          ...prev,
          exerciseTargets: [...filtered, stamped].sort((a, b) =>
            a.exerciseName.localeCompare(b.exerciseName)
          ),
        };
      });
      bumpSync();
    },
    [bumpSync]
  );

  const removeExerciseTarget = useCallback(
    (exerciseName: string) => {
      const key = normalizeExerciseKey(exerciseName);
      setState((prev) => ({
        ...prev,
        exerciseTargets: prev.exerciseTargets.filter(
          (item) => normalizeExerciseKey(item.exerciseName) !== key
        ),
      }));
      bumpSync();
    },
    [bumpSync]
  );

  // shortcut: customExercises stay device-local (used names still sync inside saved workouts).
  const addCustomExercise = useCallback(
    (name: string, category: ExerciseCategory = "custom") => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const key = normalizeExerciseKey(trimmed);
      setState((prev) => {
        const filtered = prev.customExercises.filter(
          (item) => normalizeExerciseKey(item.name) !== key
        );
        return {
          ...prev,
          customExercises: [...filtered, { name: trimmed, category }].sort((a, b) =>
            a.name.localeCompare(b.name)
          ),
        };
      });
    },
    []
  );

  const removeCustomExercise = useCallback((name: string) => {
    const key = normalizeExerciseKey(name);
    setState((prev) => ({
      ...prev,
      customExercises: prev.customExercises.filter(
        (item) => normalizeExerciseKey(item.name) !== key
      ),
    }));
  }, []);

  const startWorkoutFromTargets = useCallback(
    (items: TargetSessionSeed[], title: string = "Planned Session") => {
      const valid = items.filter((item) => item.exerciseName.trim() && item.weight > 0);
      if (valid.length === 0) return;
      setState((prev) => ({
        ...prev,
        activeDraft: {
          id: createId(),
          date: format(new Date(), "yyyy-MM-dd"),
          name: title,
          notes: "Pre-loaded from next-workout weight targets.",
          unit: prev.settings.unit,
          updatedAt: new Date().toISOString(),
          exercises: valid.map((item) => {
            const rpe = Math.max(5, Math.min(10, 10 - item.rir));
            return {
              id: createId(),
              name: item.exerciseName.trim(),
              notes: "",
              sets: Array.from({ length: 3 }, () => ({
                id: createId(),
                weight: item.weight,
                reps: item.reps,
                rir: item.rir,
                rpe,
                completed: false,
              })),
            };
          }),
        },
      }));
    },
    []
  );

  const loadDemoData = useCallback(() => {
    const demo = buildDemoWorkouts();
    setState((prev) => ({
      ...prev,
      workouts: sortWorkouts(demo),
      activeDraft: demo[0],
      deleted: [],
      exerciseTargets: [],
    }));
  }, []);

  const clearAllData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      workouts: [],
      deleted: [],
      exerciseTargets: [],
      customExercises: [],
      activeDraft: createBlankWorkout(prev.settings.unit),
    }));
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      const hasSyncableChange = Object.keys(partial).some(
        (key) => key !== "driveClientId" && key !== "autoSync" && key !== "settingsUpdatedAt"
      );
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...partial,
          ...(hasSyncableChange ? { settingsUpdatedAt: new Date().toISOString() } : {}),
        },
      }));
      if (hasSyncableChange) {
        bumpSync();
      }
    },
    [bumpSync]
  );

  const exportVault = useCallback((): KineticVault => {
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      workouts: state.workouts,
      deleted: state.deleted,
      exerciseTargets: state.exerciseTargets,
      settings: {
        unit: state.settings.unit,
        autoSync: state.settings.autoSync,
        defaultRestSeconds: state.settings.defaultRestSeconds,
        autoStartTimer: state.settings.autoStartTimer,
        timerSound: state.settings.timerSound,
        timerHaptics: state.settings.timerHaptics,
        warmupRounding: state.settings.warmupRounding,
        progressionIncrement: state.settings.progressionIncrement,
        defaultRepRangeMin: state.settings.defaultRepRangeMin,
        defaultRepRangeMax: state.settings.defaultRepRangeMax,
        defaultTargetRir: state.settings.defaultTargetRir,
        effortScale: state.settings.effortScale,
        accentTheme: state.settings.accentTheme,
        useSmartLiftPresets: state.settings.useSmartLiftPresets,
        settingsUpdatedAt: state.settings.settingsUpdatedAt,
      },
    };
  }, [
    state.workouts,
    state.deleted,
    state.exerciseTargets,
    state.settings.unit,
    state.settings.autoSync,
    state.settings.defaultRestSeconds,
    state.settings.autoStartTimer,
    state.settings.timerSound,
    state.settings.timerHaptics,
    state.settings.warmupRounding,
    state.settings.progressionIncrement,
    state.settings.defaultRepRangeMin,
    state.settings.defaultRepRangeMax,
    state.settings.defaultTargetRir,
    state.settings.effortScale,
    state.settings.accentTheme,
    state.settings.useSmartLiftPresets,
    state.settings.settingsUpdatedAt,
  ]);

  const value = useMemo<WorkoutStoreContextValue>(
    () => ({
      workouts: state.workouts,
      activeDraft: state.activeDraft,
      deleted: state.deleted,
      exerciseTargets: state.exerciseTargets,
      customExercises: state.customExercises,
      settings: state.settings,
      syncRevision,
      setActiveDraft,
      saveActiveWorkout,
      startNewWorkout,
      repeatLastWorkout,
      repeatWorkout,
      loadWorkoutIntoDraft,
      duplicateWorkout,
      deleteWorkout,
      toggleWorkoutTemplate,
      importSingleWorkout,
      applyVaultImport,
      applySyncedVault,
      upsertExerciseTarget,
      removeExerciseTarget,
      addCustomExercise,
      removeCustomExercise,
      startWorkoutFromTargets,
      loadDemoData,
      clearAllData,
      updateSettings,
      exportVault,
    }),
    [
      state,
      syncRevision,
      setActiveDraft,
      saveActiveWorkout,
      startNewWorkout,
      repeatLastWorkout,
      repeatWorkout,
      loadWorkoutIntoDraft,
      duplicateWorkout,
      deleteWorkout,
      toggleWorkoutTemplate,
      importSingleWorkout,
      applyVaultImport,
      applySyncedVault,
      upsertExerciseTarget,
      removeExerciseTarget,
      addCustomExercise,
      removeCustomExercise,
      startWorkoutFromTargets,
      loadDemoData,
      clearAllData,
      updateSettings,
      exportVault,
    ]
  );

  return <WorkoutStoreContext.Provider value={value}>{children}</WorkoutStoreContext.Provider>;
};

export function useWorkoutStore(): WorkoutStoreContextValue {
  const ctx = useContext(WorkoutStoreContext);
  if (!ctx) {
    throw new Error("useWorkoutStore must be used within a WorkoutStoreProvider");
  }
  return ctx;
}
