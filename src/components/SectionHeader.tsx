import type { ReactNode } from "react";

interface SectionHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  intro,
  align = "left",
  className = "",
}: SectionHeaderProps) {
  const alignment = align === "center" ? "max-w-[660px] mx-auto text-center" : "max-w-[720px] text-left";

  return (
    <div className={`${alignment} ${className}`}>
      {eyebrow ? (
        <p className="type-mono text-accent-text mb-1.5">{eyebrow}</p>
      ) : null}
      <h1 className="type-heading-lg text-ink">{title}</h1>
      {intro ? <p className="type-body-lg text-ink-muted mt-2.5">{intro}</p> : null}
    </div>
  );
}
