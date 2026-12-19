interface BrandMarkProps {
  className?: string;
  size?: number;
}

export function BrandMark({ className = "text-primary", size = 20 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2.5" width="20" height="5.5" rx="2.75" fill="currentColor" />
      <rect x="2" y="9.25" width="14" height="5.5" rx="2.75" fill="currentColor" />
      <rect x="2" y="16" width="8" height="5.5" rx="2.75" fill="currentColor" />
    </svg>
  );
}
