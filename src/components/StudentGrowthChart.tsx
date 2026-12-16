import { useState } from 'react';
import type { GrowthSnapshot } from '@shared/types';

type MetricKey =
  | 'compositeScore'
  | 'cgpa'
  | 'leetcodeSolved'
  | 'githubCommits'
  | 'totalSocialFollowers'
  | 'extracurricularPoints';

const METRIC_META: Record<
  MetricKey,
  { label: string; question: string; format: (v: number) => string }
> = {
  compositeScore: {
    label: 'Composite Index',
    question: 'How has the overall talent index progressed by semester?',
    format: (v) => v.toFixed(1),
  },
  cgpa: {
    label: 'CGPA',
    question: 'How has cumulative GPA changed across terms?',
    format: (v) => v.toFixed(2),
  },
  leetcodeSolved: {
    label: 'LeetCode Solved',
    question: 'How many cumulative LeetCode problems were solved by term?',
    format: (v) => String(Math.round(v)),
  },
  githubCommits: {
    label: 'GitHub Commits',
    question: 'How has 90-day repository commit velocity evolved?',
    format: (v) => String(Math.round(v)),
  },
  totalSocialFollowers: {
    label: 'Social Followers',
    question: 'How has combined follower reach grown across Instagram, LinkedIn, X, and YouTube?',
    format: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v))),
  },
  extracurricularPoints: {
    label: 'Activity Points',
    question: 'How have verified extracurricular and hackathon points accumulated?',
    format: (v) => `${Math.round(v)} pts`,
  },
};

export function StudentGrowthChart({ snapshots }: { snapshots: GrowthSnapshot[] }) {
  const [metric, setMetric] = useState<MetricKey>('compositeScore');
  const meta = METRIC_META[metric];

  if (snapshots.length === 0) {
    return (
      <div className="state-panel">
        <p style={{ margin: 0, fontWeight: 600 }}>No longitudinal snapshots recorded yet.</p>
        <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.88rem' }}>
          Record a semester checkpoint below to begin plotting this student&apos;s growth trajectory.
        </p>
      </div>
    );
  }

  const values = snapshots.map((s) => Number(s[metric]));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = rawMax === rawMin ? Math.max(1, rawMax * 0.1) : (rawMax - rawMin) * 0.15;
  const minVal = Math.max(0, rawMin - pad);
  const maxVal = rawMax + pad;

  const width = 620;
  const height = 220;
  const leftPad = 58;
  const rightPad = 68;
  const topPad = 24;
  const bottomPad = 36;
  const plotW = width - leftPad - rightPad;
  const plotH = height - topPad - bottomPad;

  const coords = snapshots.map((snap, i) => {
    const x =
      snapshots.length === 1
        ? leftPad + plotW / 2
        : leftPad + (i / (snapshots.length - 1)) * plotW;
    const ratio = maxVal === minVal ? 0.5 : (Number(snap[metric]) - minVal) / (maxVal - minVal);
    const y = topPad + plotH - ratio * plotH;
    return { x, y, snap, val: Number(snap[metric]) };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const firstVal = values[0];
  const lastVal = values[values.length - 1];
  const netChange = lastVal - firstVal;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: '0.5rem',
          marginBottom: '0.65rem',
        }}
      >
        <div>
          <h2 className="section-heading" style={{ fontSize: '1.1rem', marginBottom: '0.15rem' }}>
            {meta.question}
          </h2>
          <span className="student-meta tabular">
            First recorded ({snapshots[0].periodLabel}): {meta.format(firstVal)} | Latest (
            {snapshots[snapshots.length - 1].periodLabel}): {meta.format(lastVal)} | Net change:{' '}
            {netChange >= 0 ? '+' : ''}
            {meta.format(netChange)}
          </span>
        </div>
      </div>

      <div className="chart-tabs" role="tablist" aria-label="Growth Chart Metrics">
        {(Object.keys(METRIC_META) as MetricKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            className="chart-tab"
            aria-selected={metric === key}
            onClick={() => setMetric(key)}
          >
            {METRIC_META[key].label}
          </button>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="220"
        role="img"
        aria-label={`${meta.label} trajectory across ${snapshots.length} recorded periods`}
        style={{ display: 'block', maxWidth: '100%' }}
      >
        {/* Horizontal axis guides */}
        {[0, 0.5, 1].map((t) => {
          const y = topPad + plotH * (1 - t);
          const tickVal = minVal + (maxVal - minVal) * t;
          return (
            <g key={t}>
              <line
                x1={leftPad}
                y1={y}
                x2={width - rightPad}
                y2={y}
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />
              <text
                x={leftPad - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--ink-secondary)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {meta.format(tickVal)}
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={polyline}
          />
        )}

        {coords.map((pt, idx) => {
          const isLast = idx === coords.length - 1 && coords.length > 2;
          const label =
            pt.snap.periodLabel.length > 16
              ? `${pt.snap.periodLabel.slice(0, 15)}…`
              : pt.snap.periodLabel;
          return (
            <g key={pt.snap.id}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="5"
                fill="var(--bg-surface)"
                stroke="var(--accent)"
                strokeWidth="2.5"
              />
              <text
                x={pt.x}
                y={pt.y - 10}
                textAnchor="middle"
                fill="var(--ink-primary)"
                fontSize="11"
                fontWeight="600"
                fontFamily="var(--font-mono)"
              >
                {meta.format(pt.val)}
              </text>
              <text
                x={pt.x}
                y={height - 10}
                textAnchor={isLast ? 'end' : 'middle'}
                fill="var(--ink-secondary)"
                fontSize="10.5"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
