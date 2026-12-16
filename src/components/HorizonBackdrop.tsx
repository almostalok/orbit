import { useEffect, useState } from 'react';

export function HorizonBackdrop({ paused }: { paused: boolean }) {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (paused) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setScrollY(Math.min(window.scrollY, 640));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [paused]);

  const farOffset = paused ? 0 : scrollY * 0.08;
  const midOffset = paused ? 0 : scrollY * 0.14;

  return (
    <div
      className={`horizon-backdrop ${paused ? 'motion-paused' : ''}`}
      aria-hidden="true"
    >
      {/* Sky gradient band */}
      <div className="horizon-sky" />

      {/* Sunlit drifting cloud layer */}
      <svg
        className="horizon-clouds"
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMid slice"
        style={{ transform: `translate3d(0, ${farOffset * -0.4}px, 0)` }}
      >
        <defs>
          <radialGradient id="cloudGlowLeft" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="var(--cloud-core)" stopOpacity="0.96" />
            <stop offset="65%" stopColor="var(--cloud-mid)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--cloud-mid)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cloudGlowRight" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="var(--cloud-core)" stopOpacity="0.92" />
            <stop offset="70%" stopColor="var(--cloud-mid)" stopOpacity="0.48" />
            <stop offset="100%" stopColor="var(--cloud-mid)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g className="cloud-group cloud-drift-left">
          <ellipse cx="210" cy="230" rx="150" ry="52" fill="url(#cloudGlowLeft)" />
          <ellipse cx="145" cy="242" rx="95" ry="38" fill="url(#cloudGlowLeft)" />
          <ellipse cx="285" cy="246" rx="105" ry="34" fill="url(#cloudGlowLeft)" />
        </g>

        <g className="cloud-group cloud-drift-right">
          <ellipse cx="1220" cy="185" rx="175" ry="58" fill="url(#cloudGlowRight)" />
          <ellipse cx="1140" cy="202" rx="115" ry="42" fill="url(#cloudGlowRight)" />
          <ellipse cx="1310" cy="204" rx="115" ry="40" fill="url(#cloudGlowRight)" />
        </g>

        <g className="cloud-group cloud-drift-mid">
          <ellipse cx="720" cy="310" rx="220" ry="54" fill="url(#cloudGlowLeft)" />
        </g>
      </svg>

      {/* Layered sunlit campus horizon hills */}
      <svg
        className="horizon-hills"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        style={{ transform: `translate3d(0, ${midOffset * 0.25}px, 0)` }}
      >
        <defs>
          <linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--hill-far-top)" />
            <stop offset="100%" stopColor="var(--hill-far-bottom)" />
          </linearGradient>
          <linearGradient id="hillMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--hill-mid-top)" />
            <stop offset="100%" stopColor="var(--hill-mid-bottom)" />
          </linearGradient>
          <linearGradient id="hillNear" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--hill-near-top)" />
            <stop offset="100%" stopColor="var(--bg-canvas)" />
          </linearGradient>
        </defs>

        {/* Distant misted ridge */}
        <path
          d="M0 175 C 240 120, 440 198, 720 148 C 980 100, 1210 170, 1440 126 L1440 420 L0 420 Z"
          fill="url(#hillFar)"
        />
        {/* Sunlit rolling meadow */}
        <path
          d="M0 230 C 310 172, 540 264, 860 202 C 1110 156, 1280 218, 1440 195 L1440 420 L0 420 Z"
          fill="url(#hillMid)"
        />
        {/* Foreground hillside softly merging into page canvas */}
        <path
          d="M0 288 C 290 250, 620 330, 960 278 C 1180 246, 1330 278, 1440 265 L1440 420 L0 420 Z"
          fill="url(#hillNear)"
        />
      </svg>
    </div>
  );
}
