import { z } from "zod";

export const weightUnitSchema = z.enum(["kg", "lb"]);
export type WeightUnit = z.infer<typeof weightUnitSchema>;

export const progressionModelSchema = z.enum(["auto", "double", "top_set_rir", "linear"]);
export type ProgressionModel = z.infer<typeof progressionModelSchema>;

export const liftCategorySchema = z.enum(["lower_compound", "upper_compound", "isolation"]);
export type LiftCategory = z.infer<typeof liftCategorySchema>;

export const effortScaleSchema = z.enum(["rir", "rpe"]);
export type EffortScale = z.infer<typeof effortScaleSchema>;

export const accentThemeSchema = z.enum(["purple", "blue", "sage", "terracotta"]);
export type AccentTheme = z.infer<typeof accentThemeSchema>;

export const setSchema = z.object({
  id: z.string(),
  reps: z.number(),
  weight: z.number().optional(),
  rir: z.number().optional(),
  rpe: z.number().optional(),
  isWarmup: z.boolean().optional(),
  completed: z.boolean(),
});

export type Set = z.infer<typeof setSchema>;

export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  sets: z.array(setSchema),
  notes: z.string().optional(),
});

export type Exercise = z.infer<typeof exerciseSchema>;

export const workoutSchema = z.object({
  id: z.string(),
  date: z.string(),
  name: z.string(),
  exercises: z.array(exerciseSchema),
  notes: z.string().optional(),
  updatedAt: z.string().optional(),
  unit: weightUnitSchema.optional(),
  isTemplate: z.boolean().optional(),
});

export type Workout = z.infer<typeof workoutSchema>;

export const deletedRecordSchema = z.object({
  id: z.string(),
  deletedAt: z.string(),
});

export type DeletedRecord = z.infer<typeof deletedRecordSchema>;

export const warmupRoundingSchema = z.union([z.literal(2.5), z.literal(5)]);
export type WarmupRounding = z.infer<typeof warmupRoundingSchema>;

export const exerciseTargetSchema = z.object({
  exerciseName: z.string(),
  increment: z.number().positive(),
  repRangeMin: z.number().int().min(1).max(50),
  repRangeMax: z.number().int().min(1).max(50),
  targetRir: z.number().min(0).max(5),
  manualTargetWeight: z.number().positive().optional(),
  progressionModel: progressionModelSchema.optional(),
  updatedAt: z.string(),
});

export type ExerciseTarget = z.infer<typeof exerciseTargetSchema>;

export const appSettingsSchema = z.object({
  unit: weightUnitSchema,
  autoSync: z.boolean(),
  driveClientId: z.string().optional(),
  defaultRestSeconds: z.number().min(15).max(600).optional(),
  autoStartTimer: z.boolean().optional(),
  timerSound: z.boolean().optional(),
  timerHaptics: z.boolean().optional(),
  warmupRounding: warmupRoundingSchema.optional(),
  progressionIncrement: z.number().positive().optional(),
  defaultRepRangeMin: z.number().int().min(1).max(50).optional(),
  defaultRepRangeMax: z.number().int().min(1).max(50).optional(),
  defaultTargetRir: z.number().min(0).max(5).optional(),
  effortScale: effortScaleSchema.optional(),
  accentTheme: accentThemeSchema.optional(),
  useSmartLiftPresets: z.boolean().optional(),
  settingsUpdatedAt: z.string().optional(),
});

export type AppSettings = z.infer<typeof appSettingsSchema>;

export const vaultSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  workouts: z.array(workoutSchema),
  deleted: z.array(deletedRecordSchema).default([]),
  settings: appSettingsSchema.partial().optional(),
  exerciseTargets: z.array(exerciseTargetSchema).optional(),
});

export type KineticVault = z.infer<typeof vaultSchema>;

export function pickSyncableSettings(
  settings: Partial<AppSettings>
): Partial<AppSettings> {
  const { driveClientId: _cid, autoSync: _auto, ...syncable } = settings;
  return syncable;
}
