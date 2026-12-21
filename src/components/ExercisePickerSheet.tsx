import React, { useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type PickerCategory = "all" | "recent" | "push" | "pull" | "legs" | "isolation";

interface LibraryEntry {
  name: string;
  category: Exclude<PickerCategory, "all" | "recent">;
}

export const EXERCISE_LIBRARY: LibraryEntry[] = [
  { name: "Bench Press", category: "push" },
  { name: "Incline Barbell Press", category: "push" },
  { name: "Incline Dumbbell Press", category: "push" },
  { name: "Overhead Press", category: "push" },
  { name: "Dumbbell Shoulder Press", category: "push" },
  { name: "Dip", category: "push" },
  { name: "Barbell Row", category: "pull" },
  { name: "Pendlay Row", category: "pull" },
  { name: "Chest-Supported Row", category: "pull" },
  { name: "Weighted Pull-Up", category: "pull" },
  { name: "Pull-Up", category: "pull" },
  { name: "Lat Pulldown", category: "pull" },
  { name: "Back Squat", category: "legs" },
  { name: "Front Squat", category: "legs" },
  { name: "Deadlift", category: "legs" },
  { name: "Romanian Deadlift", category: "legs" },
  { name: "Bulgarian Split Squat", category: "legs" },
  { name: "Leg Press", category: "legs" },
  { name: "Hip Thrust", category: "legs" },
  { name: "Barbell Curl", category: "isolation" },
  { name: "Hammer Curl", category: "isolation" },
  { name: "Dumbbell Lateral Raise", category: "isolation" },
  { name: "Triceps Pushdown", category: "isolation" },
  { name: "Overhead Triceps Extension", category: "isolation" },
  { name: "Face Pull", category: "isolation" },
  { name: "Calf Raise", category: "isolation" },
];

const CATEGORY_CHIPS: { id: PickerCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "recent", label: "Recent" },
  { id: "push", label: "Push" },
  { id: "pull", label: "Pull" },
  { id: "legs", label: "Legs" },
  { id: "isolation", label: "Isolation" },
];

interface ExercisePickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recentExercises: string[];
  currentName?: string;
  title?: string;
  onSelect: (exerciseName: string) => void;
}

export const ExercisePickerSheet: React.FC<ExercisePickerSheetProps> = ({
  open,
  onOpenChange,
  recentExercises,
  currentName = "",
  title = "Pick an exercise",
  onSelect,
}) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PickerCategory>("all");

  const recentSet = useMemo(
    () => new Set(recentExercises.map((n) => n.trim().toLowerCase()).filter(Boolean)),
    [recentExercises]
  );

  const items = useMemo(() => {
    const byKey = new Map<string, { name: string; tag: string; category: PickerCategory }>();
    for (const r of recentExercises) {
      const trimmed = r.trim();
      if (!trimmed) continue;
      const lib = EXERCISE_LIBRARY.find((e) => e.name.toLowerCase() === trimmed.toLowerCase());
      byKey.set(trimmed.toLowerCase(), {
        name: trimmed,
        tag: "Recent",
        category: lib?.category ?? "all",
      });
    }
    for (const entry of EXERCISE_LIBRARY) {
      const key = entry.name.toLowerCase();
      if (!byKey.has(key)) {
        byKey.set(key, {
          name: entry.name,
          tag: entry.category[0].toUpperCase() + entry.category.slice(1),
          category: entry.category,
        });
      }
    }

    const q = query.trim().toLowerCase();
    return Array.from(byKey.values()).filter((item) => {
      if (category === "recent" && !recentSet.has(item.name.toLowerCase())) return false;
      if (category !== "all" && category !== "recent" && item.category !== category) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [recentExercises, recentSet, query, category]);

  const trimmedQuery = query.trim();
  const hasExactMatch =
    trimmedQuery.length > 0 &&
    items.some((item) => item.name.toLowerCase() === trimmedQuery.toLowerCase());

  const handleChoose = (name: string) => {
    onSelect(name.trim());
    setQuery("");
    setCategory("all");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border-0 w-full rounded-t-[28px] rounded-b-none sm:rounded-[28px] top-auto bottom-0 translate-y-0 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 max-w-[520px] max-h-[85dvh] flex flex-col gap-4 p-5 sm:p-6 text-ink">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="type-title text-ink">{title}</DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted">
            Search your recent lifts, filter by movement pattern, or type a custom name.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search
            size={17}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search or type exercise name..."
            aria-label="Search exercises"
            autoFocus
            className="w-full h-[48px] pl-11 pr-4 rounded-full bg-track type-body-sm text-ink placeholder:text-ink-muted focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_CHIPS.map((chip) => {
            const active = category === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCategory(chip.id)}
                aria-pressed={active}
                className={`shrink-0 h-[44px] px-3.5 rounded-full type-tab inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? "bg-secondary-container text-on-secondary-container font-semibold"
                    : "bg-track text-ink-inactive hover:text-ink hover:bg-toggle"
                }`}
              >
                {active ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : null}
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
          {trimmedQuery && !hasExactMatch ? (
            <button
              type="button"
              onClick={() => handleChoose(trimmedQuery)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-[16px] bg-primary-container text-on-primary-container hover:brightness-105 type-button inline-flex items-center justify-between gap-2 transition"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                Use &ldquo;{trimmedQuery}&rdquo;
              </span>
              <span className="type-key opacity-85 shrink-0">Custom</span>
            </button>
          ) : null}

          {items.length === 0 && !trimmedQuery ? (
            <p className="type-body-sm text-ink-muted py-6 text-center">
              No recent exercises in this filter yet.
            </p>
          ) : (
            items.map((item) => {
              const selected =
                currentName.trim().toLowerCase() === item.name.toLowerCase();
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleChoose(item.name)}
                  className={`w-full min-h-[48px] px-4 py-2.5 rounded-[16px] text-left flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? "bg-secondary-container text-on-secondary-container"
                      : "bg-track text-ink hover:bg-toggle"
                  }`}
                >
                  <span className="type-body-sm font-medium truncate">{item.name}</span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span className="type-key text-ink-subtle">{item.tag}</span>
                    {selected ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
