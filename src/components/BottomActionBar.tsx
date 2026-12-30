import type { ReactNode } from "react";

interface BottomActionBarProps {
  title: string;
  subline?: string;
  ghostLabel?: string;
  ghostIcon?: ReactNode;
  onGhost?: () => void;
  primaryLabel?: string;
  primaryIcon?: ReactNode;
  onPrimary?: () => void;
  show?: boolean;
}

export function BottomActionBar({
  title,
  subline,
  ghostLabel,
  ghostIcon,
  onGhost,
  primaryLabel,
  primaryIcon,
  onPrimary,
  show = true,
}: BottomActionBarProps) {
  if (!show) return null;

  return (
    <div className="fixed inset-x-0 z-40 bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-0 kinetic-solid-bar shadow-up-bar transform-gpu px-4 sm:px-8 md:pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-[1200px] mx-auto flex flex-row items-center justify-between gap-2.5 h-[72px] md:h-[80px]">
        <div className="hidden sm:block min-w-0">
          <p className="type-subtitle text-ink truncate">{title}</p>
          {subline ? (
            <p className="type-body-sm text-ink-subtle truncate tabular-nums">{subline}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto sm:shrink-0">
          {ghostLabel && onGhost ? (
            <button
              type="button"
              onClick={onGhost}
              className="inline-flex items-center justify-center gap-2 flex-1 min-w-0 sm:flex-none h-[48px] px-4 sm:px-5 rounded-full bg-secondary-container text-on-secondary-container type-button-link hover:brightness-110 active:brightness-95 transition-colors whitespace-nowrap"
            >
              {ghostIcon}
              <span className="truncate">{ghostLabel}</span>
            </button>
          ) : null}

          {primaryLabel && onPrimary ? (
            <button
              type="button"
              onClick={onPrimary}
              className="inline-flex items-center justify-center gap-2 flex-1 min-w-0 sm:flex-none h-[48px] px-5 sm:px-6 m3-fab type-button bg-primary text-on-primary hover:brightness-110 active:brightness-95 transition-colors whitespace-nowrap"
            >
              {primaryIcon}
              <span className="truncate">{primaryLabel}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
