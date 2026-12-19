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
    <div className="fixed inset-x-0 z-40 bottom-[calc(64px+env(safe-area-inset-bottom))] md:bottom-0 kinetic-frosted-bar border-t border-hairline-bar shadow-up-bar px-4 sm:px-8 md:pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-[1200px] mx-auto flex flex-row items-center justify-between gap-3 h-[68px] md:h-[78px]">
        <div className="hidden sm:block min-w-0">
          <p className="type-subtitle text-ink truncate">{title}</p>
          {subline ? (
            <p className="type-key text-ink-muted mt-0.5 truncate tabular-nums">{subline}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto sm:shrink-0">
          {ghostLabel && onGhost ? (
            <button
              type="button"
              onClick={onGhost}
              className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-none h-[44px] px-4 sm:px-5 rounded-xl border border-hairline bg-track type-button-link text-ink-soft hover:text-ink hover:bg-toggle transition-colors whitespace-nowrap"
            >
              {ghostIcon}
              <span className="truncate">{ghostLabel}</span>
            </button>
          ) : null}

          {primaryLabel && onPrimary ? (
            <button
              type="button"
              onClick={onPrimary}
              className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-none h-[44px] px-5 sm:px-6 rounded-xl type-button bg-primary text-on-primary hover:brightness-110 transition whitespace-nowrap"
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
