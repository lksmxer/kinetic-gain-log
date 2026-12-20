interface BrandMarkProps {
  className?: string;
  size?: number;
  variant?: "badge" | "mark";
}

export function BrandMark({ className = "", size = 28, variant = "badge" }: BrandMarkProps) {
  if (variant === "mark") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <rect x="5" y="4" width="6" height="24" rx="2.4" fill="currentColor" opacity="0.82" />
        <path
          d="M14.2 15.2L22.4 4.8C22.85 4.25 23.5 4 24.2 4H26.4C27.25 4 27.7 5 27.15 5.65L19.1 15.5L27.4 26.3C27.9 26.95 27.45 28 26.6 28H24.25C23.55 28 22.9 27.68 22.45 27.12L14.2 16.4C13.95 16.05 13.95 15.55 14.2 15.2Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="18" fill="var(--primary-container)" />
      <rect x="15" y="13" width="9.5" height="38" rx="4" fill="var(--primary)" />
      <path
        d="M28.6 31.2L41.8 14.3C42.4 13.5 43.35 13 44.38 13H48.2C49.65 13 50.44 14.7 49.5 15.82L36.5 31.7L49.75 48.12C50.68 49.26 49.87 51 48.4 51H44.45C43.42 51 42.45 50.52 41.83 49.7L28.6 32.8C28.18 32.3 28.18 31.7 28.6 31.2Z"
        fill="var(--on-primary-container)"
      />
    </svg>
  );
}
