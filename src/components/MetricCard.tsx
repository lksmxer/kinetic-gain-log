import { useEffect, useRef, useState } from "react";

interface MetricCardProps {
  label: string;
  value: number | string;
  decimals?: number;
  unit?: string;
  sub?: string;
  tone?: "default" | "accent";
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MetricCard({
  label,
  value,
  decimals = 0,
  unit,
  sub,
  tone = "default",
}: MetricCardProps) {
  const isNumber = typeof value === "number" && Number.isFinite(value);
  const [displayNum, setDisplayNum] = useState<number>(() => (isNumber ? value : 0));
  const startRef = useRef<number | null>(null);
  const prevRef = useRef<number>(isNumber ? value : 0);

  useEffect(() => {
    if (!isNumber) return;
    if (prefersReducedMotion()) {
      setDisplayNum(value);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) {
      setDisplayNum(to);
      return;
    }

    startRef.current = null;
    let raf = 0;
    const duration = 380;

    const tick = (now: number) => {
      if (startRef.current === null) startRef.current = now;
      const t = Math.min(1, (now - startRef.current) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayNum(from + (to - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, isNumber]);

  const formattedValue = isNumber
    ? displayNum.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : value;

  return (
    <div className="rounded-md border border-hairline bg-track px-4 py-3.5 sm:px-5 sm:py-4 min-w-0">
      <p className="type-mono text-ink-eyebrow mb-1.5 truncate">{label}</p>
      <p
        className={`type-heading-md tabular-nums truncate ${
          tone === "accent" ? "text-primary" : "text-ink"
        }`}
      >
        {formattedValue}
        {unit ? <span className="type-body-sm text-ink-muted ml-1">{unit}</span> : null}
      </p>
      {sub ? <p className="type-body-sm text-ink-muted mt-1 truncate">{sub}</p> : null}
    </div>
  );
}
