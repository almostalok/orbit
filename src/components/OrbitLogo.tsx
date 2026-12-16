export function OrbitLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="7"
        fill="var(--bg-recessed)"
        stroke="var(--border-control)"
        strokeWidth="1.5"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="12"
        ry="5.5"
        transform="rotate(-28 18 18)"
        stroke="var(--ink-primary)"
        strokeWidth="1.6"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="12"
        ry="5.5"
        transform="rotate(32 18 18)"
        stroke="var(--accent)"
        strokeWidth="1.6"
      />
      <circle cx="18" cy="18" r="3.2" fill="var(--accent)" />
    </svg>
  );
}
