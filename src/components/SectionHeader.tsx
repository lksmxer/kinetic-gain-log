import type { ReactNode } from "react";

interface SectionHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  className?: string;
}

export function SectionHeader({ eyebrow, title, intro, className = "" }: SectionHeaderProps) {
  return (
    <div className={`max-w-[660px] mx-auto text-center ${className}`}>
      {eyebrow ? (
        <p className="type-mono text-accent-text mb-3">{eyebrow}</p>
      ) : null}
      <h1 className="type-heading-lg text-ink">{title}</h1>
      {intro ? <p className="type-body-lg text-ink-muted mt-4">{intro}</p> : null}
    </div>
  );
}
