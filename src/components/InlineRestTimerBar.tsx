import React from "react";
import { Pause, Play, X } from "lucide-react";
import { formatTimerSeconds, useRestTimer } from "@/hooks/use-rest-timer";

export const InlineRestTimerBar: React.FC = () => {
  const { duration, secondsLeft, isRunning, progress, toggle, reset, adjustSeconds } =
    useRestTimer();

  const visible = isRunning || (secondsLeft > 0 && secondsLeft < duration);
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-[20px] bg-primary-container text-on-primary-container px-4 py-3 mb-5"
    >
      <div
        className="h-1.5 w-full rounded-full overflow-hidden mb-3"
        style={{ backgroundColor: "color-mix(in srgb, var(--on-primary-container) 18%, transparent)" }}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2.5">
          <span className="type-heading-md tabular-nums leading-none">
            {formatTimerSeconds(secondsLeft)}
          </span>
          <span className="type-body-sm opacity-90">
            {isRunning ? "Resting" : "Paused"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => adjustSeconds(-15)}
            aria-label="Subtract 15 seconds from rest timer"
            className="h-[44px] px-3 rounded-full bg-surface-low text-ink hover:bg-toggle type-key tabular-nums transition-colors"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => adjustSeconds(15)}
            aria-label="Add 15 seconds to rest timer"
            className="h-[44px] px-3 rounded-full bg-surface-low text-ink hover:bg-toggle type-key tabular-nums transition-colors"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={isRunning ? "Pause rest timer" : "Resume rest timer"}
            className="h-[44px] w-[44px] rounded-full bg-primary text-on-primary inline-flex items-center justify-center hover:brightness-110 transition-colors"
          >
            {isRunning ? (
              <Pause size={17} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play size={17} strokeWidth={2} className="ml-0.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Skip rest timer"
            className="h-[44px] w-[44px] rounded-full bg-surface-low text-ink hover:bg-toggle inline-flex items-center justify-center transition-colors"
          >
            <X size={17} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
