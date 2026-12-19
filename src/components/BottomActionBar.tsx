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
    <div className="fixed bottom-0 inset-x-0 z-40 bg-canvas/95 backdrop-blur-md border-t border-hairline-bar shadow-up-bar px-4 sm:px-8 pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-2.5 py-3 sm:min-h-[82px] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-0">
        <div className="min-w-0">
          <p className="type-subtitle text-ink truncate">{title}</p>
          {subline ? (
            <p className="type-body-sm text-ink-subtle truncate hidden sm:block">{subline}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          {ghostLabel && onGhost ? (
            <button
              type="button"
              onClick={onGhost}
              className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-none h-[42px] sm:h-[44px] px-4 sm:px-5 rounded-full type-button-link text-ink-inactive hover:text-ink hover:bg-toggle transition-colors whitespace-nowrap"
            >
              {ghostIcon}
              <span>{ghostLabel}</span>
            </button>
          ) : null}

          {primaryLabel && onPrimary ? (
            <button
              type="button"
              onClick={onPrimary}
              className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-none h-[42px] sm:h-[44px] px-5 sm:px-6 rounded-full type-button bg-primary text-on-primary border border-primary hover:brightness-95 transition whitespace-nowrap"
            >
              {primaryIcon}
              <span>{primaryLabel}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
