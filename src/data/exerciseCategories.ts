export type ExerciseCategory =
  | "chest"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "legs"
  | "back"
  | "glutes"
  | "abs"
  | "calves"
  | "forearms"
  | "neck"
  | "cardio"
  | "custom";

export interface ExerciseLibraryEntry {
  name: string;
  category: ExerciseCategory;
}

export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  legs: "Legs",
  back: "Back",
  glutes: "Glutes",
  abs: "Abs",
  calves: "Calves",
  forearms: "Forearms",
  neck: "Neck",
  cardio: "Cardio",
  custom: "Custom",
};
