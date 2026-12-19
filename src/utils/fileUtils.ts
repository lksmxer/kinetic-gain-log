import { vaultSchema, workoutSchema } from "@/models/workout";
import type { KineticVault, Workout } from "@/models/workout";
import sjson from "secure-json-parse";

// Format for export: JSON with custom formatting
export const exportWorkoutToText = (workout: Workout): string => {
  return JSON.stringify(workout, null, 2);
};

export const exportVaultToText = (vault: KineticVault): string => {
  return JSON.stringify(vault, null, 2);
};

export const downloadBlob = (filename: string, content: string, mime: string) => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const element = document.createElement("a");
  element.setAttribute("href", url);
  element.setAttribute("download", filename);
  element.style.display = "none";

  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
  URL.revokeObjectURL(url);
};

export const downloadWorkout = (workout: Workout) => {
  const sanitizedName = workout.name.replace(/[^a-zA-Z0-9_ -]/g, "").replace(/\s+/g, "_");
  const sanitizedDate = workout.date.replace(/[^a-zA-Z0-9_-]/g, "");
  const filename = `workout_${sanitizedName || "session"}_${sanitizedDate || "export"}.txt`;
  const text = exportWorkoutToText(workout);
  downloadBlob(filename, text, "text/plain;charset=utf-8");
};

export const importWorkoutFromObject = (obj: unknown): Workout | null => {
  const result = workoutSchema.safeParse(obj);
  if (result.success) {
    return result.data;
  } else {
    console.error("Failed to validate workout data: Invalid schema");
    return null;
  }
};

export const importWorkoutFromText = (text: string): Workout | null => {
  try {
    const parsed = sjson.parse(text, { protoAction: "remove", constructorAction: "remove" });
    return importWorkoutFromObject(parsed);
  } catch {
    console.error("Failed to parse workout file: Invalid JSON format");
    return null;
  }
};

export const importVaultFromText = (text: string): KineticVault | null => {
  try {
    const parsed = sjson.parse(text, { protoAction: "remove", constructorAction: "remove" });
    const result = vaultSchema.safeParse(parsed);
    if (result.success) return result.data;
    return null;
  } catch {
    return null;
  }
};

export type ParsedImportResult =
  | { kind: "vault"; vault: KineticVault }
  | { kind: "workout"; workout: Workout }
  | { kind: "invalid"; reason: string };

export const importAnyWorkoutData = (text: string): ParsedImportResult => {
  const trimmed = text.trim();
  if (!trimmed) {
    return { kind: "invalid", reason: "Input is empty." };
  }

  let parsed: unknown;
  try {
    parsed = sjson.parse(trimmed, { protoAction: "remove", constructorAction: "remove" });
  } catch {
    return { kind: "invalid", reason: "Invalid JSON format." };
  }

  const vaultResult = vaultSchema.safeParse(parsed);
  if (vaultResult.success) {
    return { kind: "vault", vault: vaultResult.data };
  }

  const workoutResult = workoutSchema.safeParse(parsed);
  if (workoutResult.success) {
    return { kind: "workout", workout: workoutResult.data };
  }

  return {
    kind: "invalid",
    reason: "Data does not match a KineticLog workout or full vault backup schema.",
  };
};
