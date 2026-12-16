export function OrbitLogo({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="orbit-logo-svg"
    >
      {/* Precision interrupted outer ring */}
      <path
        d="M27.6 10.2A13 13 0 1 0 30.8 18.8"
        stroke="var(--ink-primary)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Angled hyperbolic trajectory arc */}
      <path
        d="M6.4 24.4C10.1 27.6 19.6 25.1 25.8 18.2C29.4 14.2 31.1 10.1 30.2 7.6"
        stroke="var(--accent)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Central 4-point singularity core */}
      <path
        d="M18 11.4L19.7 16.3L24.6 18L19.7 19.7L18 24.6L16.3 19.7L11.4 18L16.3 16.3Z"
        fill="var(--ink-primary)"
      />
      {/* Satellite telemetry beacon at aperture break */}
      <circle cx="29.4" cy="8.4" r="2.6" fill="var(--accent)" />
    </svg>
  );
}
