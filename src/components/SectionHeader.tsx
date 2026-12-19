import type { ReactNode } from "react";

interface SectionHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({ eyebrow, title, intro, action, className = "" }: SectionHeaderProps) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline ${className}`}
    >
      <div className="max-w-[680px] min-w-0">
        {eyebrow ? (
          <p className="type-mono text-accent-text mb-2 flex items-center gap-2">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="type-heading-lg text-ink">{title}</h1>
        {intro ? <p className="type-body text-ink-muted mt-2.5">{intro}</p> : null}
      </div>
      {action ? <div className="shrink-0 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}
