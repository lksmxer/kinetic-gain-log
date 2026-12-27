import React, { useDeferredValue, useMemo, useState } from "react";
import { Check, Plus, Search, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  EXERCISE_CATEGORY_LABELS,
  EXERCISE_LIBRARY_MAP,
  filterExercisePickerItems,
  MUSCLE_CATEGORIES,
  type ExerciseCategory,
  type ExerciseLibraryEntry,
  type PickerCategory,
} from "@/data/exercises";

const EMPTY_CUSTOM: ExerciseLibraryEntry[] = [];

const CATEGORY_CHIPS: { id: PickerCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "recent", label: "Recent" },
  { id: "custom", label: "Custom" },
  ...MUSCLE_CATEGORIES.map((id) => ({ id, label: EXERCISE_CATEGORY_LABELS[id] })),
];

interface ExercisePickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recentExercises: string[];
  customExercises?: ExerciseLibraryEntry[];
  currentName?: string;
  title?: string;
  onSelect: (exerciseName: string) => void;
  onAddCustomExercise?: (name: string, category: ExerciseCategory) => void;
  onRemoveCustomExercise?: (name: string) => void;
}

export const ExercisePickerSheet: React.FC<ExercisePickerSheetProps> = ({
  open,
  onOpenChange,
  recentExercises,
  customExercises = EMPTY_CUSTOM,
  currentName = "",
  title = "Pick an exercise",
  onSelect,
  onAddCustomExercise,
  onRemoveCustomExercise,
}) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PickerCategory>("all");
  const [customCategory, setCustomCategory] = useState<ExerciseCategory>("custom");
  const deferredQuery = useDeferredValue(query);

  const items = useMemo(
    () =>
      open ? filterExercisePickerItems(recentExercises, customExercises, deferredQuery, category) : [],
    [open, recentExercises, customExercises, deferredQuery, category]
  );

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return false;
    const key = trimmedQuery.toLowerCase();
    return (
      EXERCISE_LIBRARY_MAP.has(key) ||
      customExercises.some((e) => e.name.trim().toLowerCase() === key) ||
      recentExercises.some((n) => n.trim().toLowerCase() === key)
    );
  }, [recentExercises, customExercises, trimmedQuery]);

  const handleChoose = (name: string) => {
    onSelect(name.trim());
    setQuery("");
    setCategory("all");
    setCustomCategory("custom");
    onOpenChange(false);
  };

  const handleAddCustom = () => {
    if (!trimmedQuery) return;
    onAddCustomExercise?.(trimmedQuery, customCategory);
    handleChoose(trimmedQuery);
  };

  const handleCategoryChange = (next: PickerCategory) => {
    setCategory(next);
    if (next !== "all" && next !== "recent") {
      setCustomCategory(next);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border-0 w-full rounded-t-[28px] rounded-b-none sm:rounded-[28px] top-auto bottom-0 translate-y-0 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 max-w-[540px] max-h-[85dvh] flex flex-col gap-3.5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 text-ink">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="type-title text-ink">{title}</DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted">
            Search the library, filter by muscle group, or save a custom exercise.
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
            placeholder="Search or type custom exercise..."
            aria-label="Search exercises"
            autoFocus
            className="w-full h-[48px] pl-11 pr-4 rounded-full bg-track type-body-sm text-ink placeholder:text-ink-muted focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="relative shrink-0 -mx-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 px-1 pr-8">
            {CATEGORY_CHIPS.map((chip) => {
              const active = category === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleCategoryChange(chip.id)}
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
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface-low to-transparent"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
          {trimmedQuery && !hasExactMatch ? (
            <div className="rounded-[18px] bg-primary-container text-on-primary-container p-2.5 space-y-2">
              <button
                type="button"
                onClick={handleAddCustom}
                className="w-full min-h-[44px] px-3 rounded-[12px] hover:brightness-105 type-button inline-flex items-center justify-between gap-2 transition"
              >
                <span className="inline-flex items-center gap-2 min-w-0 truncate">
                  <Plus size={16} strokeWidth={2} aria-hidden="true" />
                  Save &amp; use &ldquo;{trimmedQuery}&rdquo;
                </span>
                <span className="type-key opacity-85 shrink-0">
                  {EXERCISE_CATEGORY_LABELS[customCategory]}
                </span>
              </button>
              {onAddCustomExercise ? (
                <div className="flex items-center gap-2 px-1">
                  <label htmlFor="custom-ex-category" className="type-key opacity-85 shrink-0">
                    Muscle group
                  </label>
                  <select
                    id="custom-ex-category"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as ExerciseCategory)}
                    className="flex-1 min-w-0 h-[44px] px-3 rounded-[12px] bg-surface-low text-ink type-body-sm"
                  >
                    <option value="custom">Custom (uncategorized)</option>
                    {MUSCLE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {EXERCISE_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          ) : null}

          {items.length === 0 && !trimmedQuery ? (
            <p className="type-body-sm text-ink-muted py-6 text-center">
              {category === "custom"
                ? "No saved custom exercises yet. Type a name above to add one."
                : "No exercises in this filter yet."}
            </p>
          ) : (
            items.map((item) => {
              const selected = currentName.trim().toLowerCase() === item.name.toLowerCase();
              return (
                <div
                  key={item.name}
                  className="flex items-center gap-1.5 [content-visibility:auto] [contain-intrinsic-size:auto_52px]"
                >
                  <button
                    type="button"
                    onClick={() => handleChoose(item.name)}
                    className={`flex-1 min-w-0 min-h-[48px] px-4 py-2.5 rounded-[16px] text-left flex items-center justify-between gap-3 transition-colors ${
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
                  {item.isCustom && onRemoveCustomExercise ? (
                    <button
                      type="button"
                      onClick={() => onRemoveCustomExercise(item.name)}
                      aria-label={`Delete custom exercise ${item.name}`}
                      className="h-[44px] w-[44px] shrink-0 rounded-full bg-track text-ink-muted hover:text-danger hover:bg-toggle inline-flex items-center justify-center transition-colors"
                    >
                      <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
