import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { format } from "date-fns";
import {
  AppSettings,
  appSettingsSchema,
  DeletedRecord,
  deletedRecordSchema,
  KineticVault,
  Workout,
  workoutSchema,
} from "@/models/workout";
import { buildDemoWorkouts } from "@/lib/demoData";
import { mergeVaults } from "@/lib/syncMerge";
import { z } from "zod";

const STORAGE_KEY = "kinetic-gain-log-v2";

interface PersistedState {
  workouts: Workout[];
  activeDraft: Workout;
  deleted: DeletedRecord[];
  settings: AppSettings;
}

const persistedSchema = z.object({
  workouts: z.array(workoutSchema).default([]),
  activeDraft: workoutSchema.optional(),
  deleted: z.array(deletedRecordSchema).default([]),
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
};

export function createBlankWorkout(unit: AppSettings["unit"] = "kg", name: string = "New Workout"): Workout {
  return {
    id: uuidv4(),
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
    id: uuidv4(),
    date: format(new Date(), "yyyy-MM-dd"),
    name: source.name,
    notes: "",
    unit: source.unit ?? unit,
    updatedAt: new Date().toISOString(),
    exercises: source.exercises.map((exercise) => ({
      id: uuidv4(),
      name: exercise.name,
      notes: exercise.notes,
      sets: exercise.sets.map((set) => ({
        id: uuidv4(),
        weight: set.weight,
        reps: set.reps,
        rir: set.rir,
        rpe: set.rpe,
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
    };
    return {
      workouts: sortWorkouts(result.data.workouts),
      activeDraft: result.data.activeDraft ?? createBlankWorkout(settings.unit),
      deleted: result.data.deleted,
      settings,
    };
  } catch {
    return {
      workouts: [],
      activeDraft: createBlankWorkout("kg"),
      deleted: [],
      settings: DEFAULT_SETTINGS,
    };
  }
}

interface WorkoutStoreContextValue {
  workouts: Workout[];
  activeDraft: Workout;
  deleted: DeletedRecord[];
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
  importSingleWorkout: (workout: Workout, mode: "open" | "save") => void;
  applyVaultImport: (vault: KineticVault, mode: "merge" | "replace") => void;
  applySyncedVault: (vault: KineticVault) => void;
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / private browsing errors
    }
  }, [state]);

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
            settings: {
              ...prev.settings,
              unit: vault.settings?.unit ?? prev.settings.unit,
              defaultRestSeconds:
                vault.settings?.defaultRestSeconds ?? prev.settings.defaultRestSeconds,
              autoStartTimer: vault.settings?.autoStartTimer ?? prev.settings.autoStartTimer,
              timerSound: vault.settings?.timerSound ?? prev.settings.timerSound,
              timerHaptics: vault.settings?.timerHaptics ?? prev.settings.timerHaptics,
              warmupRounding: vault.settings?.warmupRounding ?? prev.settings.warmupRounding,
            },
          };
        }
        const merged = mergeVaults(
          { workouts: prev.workouts, deleted: prev.deleted },
          { workouts: vault.workouts, deleted: vault.deleted ?? [] }
        );
        return {
          ...prev,
          workouts: merged.workouts,
          deleted: merged.deleted,
        };
      });
      bumpSync();
    },
    [bumpSync]
  );

  const applySyncedVault = useCallback((vault: KineticVault) => {
    setState((prev) => ({
      ...prev,
      workouts: sortWorkouts(vault.workouts),
      deleted: vault.deleted ?? [],
    }));
  }, []);

  const loadDemoData = useCallback(() => {
    const demo = buildDemoWorkouts();
    setState((prev) => ({
      ...prev,
      workouts: sortWorkouts(demo),
      activeDraft: demo[0],
      deleted: [],
    }));
    bumpSync();
  }, [bumpSync]);

  const clearAllData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      workouts: [],
      deleted: [],
      activeDraft: createBlankWorkout(prev.settings.unit),
    }));
    bumpSync();
  }, [bumpSync]);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const exportVault = useCallback((): KineticVault => {
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      workouts: state.workouts,
      deleted: state.deleted,
      settings: {
        unit: state.settings.unit,
        autoSync: state.settings.autoSync,
        defaultRestSeconds: state.settings.defaultRestSeconds,
        autoStartTimer: state.settings.autoStartTimer,
        timerSound: state.settings.timerSound,
        timerHaptics: state.settings.timerHaptics,
        warmupRounding: state.settings.warmupRounding,
      },
    };
  }, [
    state.workouts,
    state.deleted,
    state.settings.unit,
    state.settings.autoSync,
    state.settings.defaultRestSeconds,
    state.settings.autoStartTimer,
    state.settings.timerSound,
    state.settings.timerHaptics,
    state.settings.warmupRounding,
  ]);

  const value = useMemo<WorkoutStoreContextValue>(
    () => ({
      workouts: state.workouts,
      activeDraft: state.activeDraft,
      deleted: state.deleted,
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
      importSingleWorkout,
      applyVaultImport,
      applySyncedVault,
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
      importSingleWorkout,
      applyVaultImport,
      applySyncedVault,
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
