// Four tiles for the four pillars; the cut corner marks the one under review.
export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="7" fill="var(--brand-fill)" />
      <g fill="var(--on-brand)">
        <path d="M7 7h8v8H7z" />
        <path d="M17 7h4l4 4v4h-8z" />
        <path d="M7 17h8v8H7z" />
        <path d="M17 17h8v8h-8z" opacity="0.55" />
      </g>
    </svg>
  );
}
