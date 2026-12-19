import { z } from "zod";

export const weightUnitSchema = z.enum(["kg", "lb"]);
export type WeightUnit = z.infer<typeof weightUnitSchema>;

export const setSchema = z.object({
  id: z.string(),
  reps: z.number(),
  weight: z.number().optional(),
  rir: z.number().optional(),
  rpe: z.number().optional(),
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
});

export type Workout = z.infer<typeof workoutSchema>;

export const deletedRecordSchema = z.object({
  id: z.string(),
  deletedAt: z.string(),
});

export type DeletedRecord = z.infer<typeof deletedRecordSchema>;

export const appSettingsSchema = z.object({
  unit: weightUnitSchema,
  autoSync: z.boolean(),
  driveClientId: z.string().optional(),
});

export type AppSettings = z.infer<typeof appSettingsSchema>;

export const vaultSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  workouts: z.array(workoutSchema),
  deleted: z.array(deletedRecordSchema).default([]),
  settings: appSettingsSchema.partial().optional(),
});

export type KineticVault = z.infer<typeof vaultSchema>;
