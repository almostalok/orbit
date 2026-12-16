import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { TALENT_LENSES } from '@shared/scoring';
import type { GrowthSnapshot, ScoredStudent, TalentLensId } from '@shared/types';
import { api } from '../api/client';
import { HorizonBackdrop } from '../components/HorizonBackdrop';
import { OrbitLogo } from '../components/OrbitLogo';
import { useReveal } from '../hooks/useReveal';
import { formatCompactNumber, formatDelta, getInitials } from '../utils/format';

interface SignalDomain {
  id: string;
  index: string;
  title: string;
  headline: string;
  summary: string;
  metrics: Array<{ label: string; detail: string }>;
  ctaLabel: string;
  ctaTo: string;
}

const SIGNAL_DOMAINS: SignalDomain[] = [
  {
    id: 'coding',
    index: '01',
    title: 'Coding & Open Source',
    headline: 'Live commits, algorithm depth, and contest consistency.',
    summary:
      'Sync real public profiles from GitHub, LeetCode, and Codeforces alongside CodeChef, HackerRank, and Kaggle milestones without manual spreadsheet chasing.',
    metrics: [
      { label: 'GitHub Activity', detail: '90-day commits, public repositories, total stars, top languages' },
      { label: 'LeetCode Split', detail: 'Total solved broken down by Easy, Medium, Hard & contest rating' },
      { label: 'Competitive Ranks', detail: 'Codeforces current & max rating, CodeChef, HackerRank badges' },
    ],
    ctaLabel: 'Filter Coding Talent',
    ctaTo: '/leaderboard?lens=coding',
  },
  {
    id: 'academics',
    index: '02',
    title: 'Academics & Assessments',
    headline: 'Semester GPA paired with granular exam and mock logs.',
    summary:
      'Keep cumulative CGPA, latest SGPA, attendance, active backlogs, aptitude benchmarks, and department test results side by side on one record.',
    metrics: [
      { label: 'Semester Ledger', detail: 'CGPA, latest SGPA, attendance %, completed credits, active backlogs' },
      { label: 'Assessment Log', detail: 'Individual exam, coding test, system design, and aptitude scores' },
      { label: 'Zero-Backlog Filter', detail: 'One-click placement eligibility filtering on the leaderboard' },
    ],
    ctaLabel: 'Filter Academic Honors',
    ctaTo: '/leaderboard?lens=academics',
  },
  {
    id: 'extracurricular',
    index: '03',
    title: 'Extracurricular Impact',
    headline: 'Verified hackathons, club leadership, and publications.',
    summary:
      'Capture campus organizers, hackathon winners, student researchers, varsity captains, and open-source maintainers with structured impact points.',
    metrics: [
      { label: 'Activity Ledger', detail: 'Categorized roles across Hackathons, Clubs, Research, Sports, Community' },
      { label: 'Research Output', detail: 'Published workshop and conference papers tracked with authorship roles' },
      { label: 'Weighted Points', detail: 'Automatic recalculation as coordinators log new verified entries' },
    ],
    ctaLabel: 'View Top Organizers',
    ctaTo: '/leaderboard?sortBy=extracurricularPoints',
  },
  {
    id: 'social',
    index: '04',
    title: 'Instagram & Social Reach',
    headline: 'Measure creator reach and community voice cleanly.',
    summary:
      'Track Instagram, LinkedIn, X, and YouTube audiences on a logarithmic scale so campus creators and technical educators stand out without distorting engineering ranks.',
    metrics: [
      { label: 'Instagram Focus', detail: 'Handle tracking, follower counts, and direct minimum follower filters' },
      { label: 'Cross-Platform Sum', detail: 'Combined audience across Instagram, LinkedIn, X, and YouTube' },
      { label: 'Balanced Math', detail: 'Logarithmic normalization rewards real milestones from 1k to 50k+' },
    ],
    ctaLabel: 'Filter By Social Reach',
    ctaTo: '/leaderboard?lens=campus_reach',
  },
  {
    id: 'weights',
    index: '05',
    title: 'Custom Cohort Lenses',
    headline: 'Tune institutional scoring weights for every drive.',
    summary:
      'Every recruiting partner evaluates talent differently. Switch instant lenses or calibrate exact percentages across all five domains before exporting.',
    metrics: [
      { label: 'Preset Lenses', detail: 'Balanced Index, Engineering, Academic Honors, and Campus Leaders' },
      { label: 'Custom Weights', detail: 'Adjust Academics, Coding, Tests, Activities, and Social in real time' },
      { label: 'Shortlist Cohorts', detail: 'Pin filtered candidates into named placement drives and export CSV' },
    ],
    ctaLabel: 'Calibrate Index Weights',
    ctaTo: '/scoring',
  },
];

export function LandingPage() {
  const [ambientPaused, setAmbientPaused] = useState(false);

  // Live Interactive Preview state
  const [previewLens, setPreviewLens] = useState<TalentLensId>('balanced');
  const [previewIgOnly, setPreviewIgOnly] = useState(false);
  const [previewStudents, setPreviewStudents] = useState<ScoredStudent[]>([]);
  const [previewTotal, setPreviewTotal] = useState<number>(0);
  const [previewIsSample, setPreviewIsSample] = useState<boolean>(false);
  const [previewLoading, setPreviewLoading] = useState<boolean>(true);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Interactive 5-signal switcher
  const [activeDomainId, setActiveDomainId] = useState<string>('coding');

  // Interactive Trajectory showcase
  const [trajectoryStudentId, setTrajectoryStudentId] = useState<string>('stu-aarav-mehta');
  const [trajectorySnapshots, setTrajectorySnapshots] = useState<GrowthSnapshot[]>([]);
  const [trajectoryName, setTrajectoryName] = useState<string>('Aarav Mehta');

  const signalsReveal = useReveal(0.1);
  const growthReveal = useReveal(0.12);
  const workflowsReveal = useReveal(0.12);
  const closingReveal = useReveal(0.15);

  useEffect(() => {
    let active = true;
    setPreviewLoading(true);
    setPreviewError(null);
    api
      .getLeaderboard({
        lens: previewLens,
        minInstagramFollowers: previewIgOnly ? 10000 : undefined,
        sortBy: 'composite',
        sortDir: 'desc',
      })
      .then((res) => {
        if (!active) return;
        setPreviewStudents(res.students.slice(0, 5));
        setPreviewTotal(res.totalCount);
        setPreviewIsSample(res.sampleCount > 0);
      })
      .catch((err) => {
        if (!active) return;
        setPreviewError(err instanceof Error ? err.message : 'Unable to reach live preview API.');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [previewLens, previewIgOnly]);

  useEffect(() => {
    let active = true;
    api
      .getStudent(trajectoryStudentId)
      .then((res) => {
        if (!active) return;
        setTrajectorySnapshots(res.snapshots);
        setTrajectoryName(res.student.fullName);
      })
      .catch(() => {
        if (!active) return;
        setTrajectorySnapshots([]);
      });
    return () => {
      active = false;
    };
  }, [trajectoryStudentId]);

  const activeDomain =
    SIGNAL_DOMAINS.find((d) => d.id === activeDomainId) ?? SIGNAL_DOMAINS[0];

  // Build trajectory SVG coordinates for Section 3
  const trajCoords = (() => {
    if (trajectorySnapshots.length === 0) return [];
    const vals = trajectorySnapshots.map((s) => s.compositeScore);
    const minV = Math.max(0, Math.min(...vals) - 5);
    const maxV = Math.min(100, Math.max(...vals) + 4);
    const w = 520;
    const h = 190;
    const lp = 44;
    const rp = 44;
    const tp = 26;
    const bp = 34;
    const pw = w - lp - rp;
    const ph = h - tp - bp;

    return trajectorySnapshots.map((s, idx) => {
      const x =
        trajectorySnapshots.length === 1
          ? lp + pw / 2
          : lp + (idx / (trajectorySnapshots.length - 1)) * pw;
      const ratio = maxV === minV ? 0.5 : (s.compositeScore - minV) / (maxV - minV);
      const y = tp + ph - ratio * ph;
      return { x, y, snap: s };
    });
  })();

  const trajPolyline = trajCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  return (
    <div className="landing-root">
      {/* SECTION 1: SUNLIT HORIZON HERO + EMERGING LIVE PRODUCT PREVIEW */}
      <section className="landing-hero-stage" aria-label="Orbit Overview">
        <HorizonBackdrop paused={ambientPaused} />

        <div className="landing-hero-inner">
          <div className="hero-top-meta hero-stagger" style={{ ['--stagger' as string]: 0 }}>
            <span className="hero-announcement">
              Institutional Talent &amp; Growth Ledger
            </span>
            <button
              type="button"
              className="btn btn-compact motion-toggle-btn"
              onClick={() => setAmbientPaused((p) => !p)}
              aria-pressed={ambientPaused}
            >
              {ambientPaused ? 'Resume Sky Motion' : 'Pause Sky Motion'}
            </button>
          </div>

          <h1 className="landing-h1 hero-stagger" style={{ ['--stagger' as string]: 1 }}>
            Track every student&apos;s
            <br />
            <em>growth</em> across <em>every</em> arena.
          </h1>

          <p className="landing-lead hero-stagger" style={{ ['--stagger' as string]: 2 }}>
            Orbit unifies live GitHub commits, LeetCode depth, Codeforces ratings, semester CGPA,
            test logs, verified extracurriculars, and Instagram or LinkedIn reach into one
            filterable college leaderboard.
          </p>

          <div className="hero-cta-row hero-stagger" style={{ ['--stagger' as string]: 3 }}>
            <Link to="/leaderboard" className="btn btn-pill btn-primary">
              Open Talent Leaderboard
            </Link>
            <Link to="/import" className="btn btn-pill hero-secondary-btn">
              Import Roster CSV
            </Link>
          </div>

          {/* LIVE INTERACTIVE PRODUCT PREVIEW EMERGING FROM THE HORIZON */}
          <div
            className="hero-preview-shell hero-stagger"
            style={{ ['--stagger' as string]: 4 }}
            aria-label="Interactive Orbit Leaderboard Preview"
          >
            <div className="preview-chrome">
              <div className="preview-chrome-left">
                <OrbitLogo size={22} />
                <span className="preview-chrome-title">Orbit Workspace</span>
                <span className="preview-chrome-path mono">/leaderboard</span>
                {previewIsSample && <span className="sample-tag">SAMPLE DATASET</span>}
              </div>
              <div className="preview-chrome-right">
                <Link to="/leaderboard" className="btn btn-compact">
                  Full Filters ({previewTotal || '...'})
                </Link>
              </div>
            </div>

            <div className="preview-toolbar">
              <div className="preview-lens-group" role="group" aria-label="Preview Scoring Lens">
                {TALENT_LENSES.map((lens) => (
                  <button
                    key={lens.id}
                    type="button"
                    className="preview-chip"
                    aria-pressed={previewLens === lens.id}
                    onClick={() => setPreviewLens(lens.id)}
                  >
                    {lens.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="preview-chip"
                aria-pressed={previewIgOnly}
                onClick={() => setPreviewIgOnly((v) => !v)}
              >
                {previewIgOnly ? 'Filter Active: IG >= 10k' : 'Try Filter: IG >= 10k'}
              </button>
            </div>

            {previewLoading ? (
              <div className="preview-state" role="status">
                Loading live Orbit leaderboard preview...
              </div>
            ) : previewError ? (
              <div className="preview-state">{previewError}</div>
            ) : previewStudents.length === 0 ? (
              <div className="preview-state">
                No students in this roster yet. Import a CSV or restore the sample dataset.
              </div>
            ) : (
              <div className="preview-table-scroll">
                <table className="preview-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Student</th>
                      <th>Composite</th>
                      <th>Term Δ</th>
                      <th>CGPA / Tests</th>
                      <th>GitHub &amp; LeetCode</th>
                      <th>Activity</th>
                      <th>Instagram / Social</th>
                    </tr>
                  </thead>
                  <tbody className="tabular">
                    {previewStudents.map((stu, idx) => (
                      <tr
                        key={`${previewLens}-${previewIgOnly}-${stu.id}`}
                        className="preview-row-animate"
                        style={{ ['--row-i' as string]: idx }}
                      >
                        <td>
                          <span className={`rank-num ${stu.rank <= 3 ? 'rank-top' : ''}`}>
                            {String(stu.rank).padStart(2, '0')}
                          </span>
                        </td>
                        <td>
                          <div className="preview-stu-cell">
                            <span className="avatar-monogram preview-avatar" aria-hidden="true">
                              {getInitials(stu.fullName)}
                            </span>
                            <div>
                              <Link to={`/students/${stu.id}`} className="student-name-link">
                                {stu.fullName}
                              </Link>
                              <div className="student-meta">
                                <span className="mono">{stu.rollNumber}</span> | {stu.department}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="preview-score-cell">
                            <strong>{stu.scores.compositeScore.toFixed(1)}</strong>
                            <span className="preview-mini-track" aria-hidden="true">
                              <span
                                className="preview-mini-fill"
                                style={{ width: `${Math.min(100, stu.scores.compositeScore)}%` }}
                              />
                            </span>
                          </div>
                        </td>
                        <td>
                          <span
                            className={
                              stu.growthDelta > 0
                                ? 'delta-up'
                                : stu.growthDelta < 0
                                  ? 'delta-down'
                                  : 'delta-flat'
                            }
                          >
                            {formatDelta(stu.growthDelta)}
                          </span>
                        </td>
                        <td>
                          {stu.cgpa.toFixed(2)} | {stu.avgTestScore.toFixed(0)}%
                        </td>
                        <td>
                          GH {stu.githubCommits90d}c | LC {stu.leetcodeSolved}
                        </td>
                        <td>{stu.extracurricularPoints} pts</td>
                        <td>
                          IG {formatCompactNumber(stu.instagramFollowers)}{' '}
                          <span className="student-meta">
                            ({formatCompactNumber(stu.totalSocialFollowers)} total)
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: FIVE SIGNAL DOMAINS (INTERACTIVE ASYMMETRIC SWITCHER) */}
      <section className="landing-section" aria-label="Tracked Growth Signals">
        <div
          ref={signalsReveal.ref}
          className={`landing-container reveal-block ${signalsReveal.visible ? 'reveal-visible' : ''}`}
        >
          <div className="landing-split-header">
            <div>
              <p className="landing-kicker mono">01 / SIGNAL ARCHITECTURE</p>
              <h2 className="landing-h2">
                Five domains, unified in one <em>transparent</em> index.
              </h2>
            </div>
            <p className="landing-section-copy">
              Colleges rarely have one kind of standout student. Orbit tracks engineering output,
              academic rigor, extracurricular leadership, and creator reach without flattening one
              into another.
            </p>
          </div>

          <div className="signals-workbench">
            <div className="signals-rail" role="tablist" aria-label="Tracked Domains">
              {SIGNAL_DOMAINS.map((domain) => (
                <button
                  key={domain.id}
                  type="button"
                  role="tab"
                  aria-selected={activeDomainId === domain.id}
                  className="signal-rail-btn"
                  onClick={() => setActiveDomainId(domain.id)}
                >
                  <span className="mono signal-idx">{domain.index}</span>
                  <span className="signal-rail-title">{domain.title}</span>
                </button>
              ))}
            </div>

            <div key={activeDomain.id} className="signal-detail-panel domain-panel-fade" role="tabpanel">
              <div className="mono signal-panel-tag">
                DOMAIN {activeDomain.index} / {activeDomain.title.toUpperCase()}
              </div>
              <h3 className="signal-panel-h3">{activeDomain.headline}</h3>
              <p className="signal-panel-copy">{activeDomain.summary}</p>

              <div className="signal-metrics-list">
                {activeDomain.metrics.map((m) => (
                  <div key={m.label} className="signal-metric-row">
                    <strong>{m.label}</strong>
                    <span>{m.detail}</span>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '1.25rem' }}>
                <Link to={activeDomain.ctaTo} className="btn btn-primary btn-pill">
                  {activeDomain.ctaLabel}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: LONGITUDINAL GROWTH TRAJECTORY SHOWCASE */}
      <section className="landing-band-recessed" aria-label="Individual Growth Tracking">
        <div
          ref={growthReveal.ref}
          className={`landing-container reveal-block ${growthReveal.visible ? 'reveal-visible' : ''}`}
        >
          <div className="growth-showcase-grid">
            <div className="growth-card-visual">
              <div className="growth-card-top">
                <div>
                  <span className="mono student-meta">INDIVIDUAL TRAJECTORY</span>
                  <h3 style={{ margin: '0.2rem 0 0', fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
                    {trajectoryName}
                  </h3>
                </div>
                <div className="growth-switcher" role="group" aria-label="Select Sample Trajectory">
                  {[
                    { id: 'stu-aarav-mehta', label: 'Aarav' },
                    { id: 'stu-diya-nair', label: 'Diya' },
                    { id: 'stu-vikram-rao', label: 'Vikram' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="preview-chip"
                      aria-pressed={trajectoryStudentId === item.id}
                      onClick={() => setTrajectoryStudentId(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {trajCoords.length > 0 ? (
                <svg
                  viewBox="0 0 520 190"
                  width="100%"
                  height="190"
                  role="img"
                  aria-label={`Semester growth trajectory for ${trajectoryName}`}
                  style={{ display: 'block', marginTop: '0.75rem' }}
                >
                  <line x1="44" y1="30" x2="476" y2="30" stroke="var(--border-hairline)" strokeWidth="1" />
                  <line x1="44" y1="90" x2="476" y2="90" stroke="var(--border-hairline)" strokeWidth="1" />
                  <line x1="44" y1="150" x2="476" y2="150" stroke="var(--border-hairline)" strokeWidth="1" />
                  {trajCoords.length > 1 && (
                    <polyline
                      key={trajectoryStudentId}
                      className="traj-line-animate"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={trajPolyline}
                    />
                  )}
                  {trajCoords.map((pt, i) => (
                    <g key={pt.snap.id} className="traj-node-fade" style={{ ['--node-i' as string]: i }}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="5.5"
                        fill="var(--bg-surface)"
                        stroke="var(--accent)"
                        strokeWidth="2.5"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 11}
                        textAnchor="middle"
                        fill="var(--ink-primary)"
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="var(--font-mono)"
                      >
                        {pt.snap.compositeScore.toFixed(1)}
                      </text>
                      <text
                        x={pt.x}
                        y="176"
                        textAnchor="middle"
                        fill="var(--ink-secondary)"
                        fontSize="11"
                      >
                        {pt.snap.periodLabel}
                      </text>
                    </g>
                  ))}
                </svg>
              ) : (
                <p className="student-meta" style={{ padding: '2rem 0' }}>
                  No snapshots recorded for this student yet.
                </p>
              )}
            </div>

            <div>
              <p className="landing-kicker mono">02 / LONGITUDINAL GROWTH</p>
              <h2 className="landing-h2">
                Spot <em>quiet climbers</em> before placement season.
              </h2>
              <p className="landing-section-copy">
                Single-semester snapshots miss upward velocity. Orbit stores term checkpoints across
                CGPA, test scores, commits, solved problems, activity points, and social audience so
                faculty can identify rapidly improving students early.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '1.35rem' }}>
                <Link
                  to={`/students/${trajectoryStudentId}`}
                  className="btn btn-primary btn-pill"
                >
                  Open {trajectoryName}&apos;s 360 Profile
                </Link>
                <Link to="/compare" className="btn btn-pill">
                  Compare Candidates Side-by-Side
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: BUILT WORKFLOWS */}
      <section className="landing-section" aria-label="Platform Workflows">
        <div
          ref={workflowsReveal.ref}
          className={`landing-container reveal-block ${workflowsReveal.visible ? 'reveal-visible' : ''}`}
        >
          <p className="landing-kicker mono">03 / WORKFLOWS READY NOW</p>
          <h2 className="landing-h2" style={{ maxWidth: '24ch' }}>
            Every screen built for real college evaluations.
          </h2>

          <div className="workflows-grid">
            {[
              {
                num: '01',
                title: 'Multi-Facet Leaderboard',
                desc: 'Filter cohorts by CGPA, zero backlogs, GitHub commits, LeetCode solved, Codeforces rating, extracurricular points, and Instagram followers.',
                to: '/leaderboard',
                action: 'Open Leaderboard',
              },
              {
                num: '02',
                title: 'Candidate Comparison',
                desc: 'Line up two to four students side-by-side across academic metrics, coding velocity, and social footprint with automatic category leaders.',
                to: '/compare',
                action: 'Open Compare Matrix',
              },
              {
                num: '03',
                title: 'CSV Import & Live API Sync',
                desc: 'Upload institutional spreadsheets by roll number and trigger live fetches against GitHub, LeetCode GraphQL, and Codeforces APIs.',
                to: '/import',
                action: 'Import & Sync Data',
              },
              {
                num: '04',
                title: 'Weights & Shortlist Cohorts',
                desc: 'Tune scoring percentages with instant top-rank previews and organize shortlisted students into exportable placement cohorts.',
                to: '/scoring',
                action: 'Configure Weights',
              },
            ].map((wf, idx) => (
              <article
                key={wf.num}
                className="workflow-card reveal-child"
                style={{ ['--stagger' as string]: idx }}
              >
                <span className="mono workflow-num">{wf.num}</span>
                <h3 className="workflow-title">{wf.title}</h3>
                <p className="workflow-desc">{wf.desc}</p>
                <Link to={wf.to} className="workflow-link">
                  {wf.action}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: CLOSING HORIZON CTA */}
      <section className="landing-closing-band" aria-label="Launch Orbit">
        <div
          ref={closingReveal.ref}
          className={`landing-container reveal-block ${closingReveal.visible ? 'reveal-visible' : ''}`}
          style={{ textAlign: 'center' }}
        >
          <h2 className="landing-h2" style={{ margin: '0 auto 0.65rem', maxWidth: '22ch' }}>
            Examine talent with <em>verifiable</em> clarity.
          </h2>
          <p className="landing-section-copy" style={{ margin: '0 auto 1.5rem', maxWidth: '54ch' }}>
            Inspect the live leaderboard with labeled sample records or upload your own department
            roster to track every student from semester one through placement.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem' }}>
            <Link to="/leaderboard" className="btn btn-primary btn-pill">
              Launch Talent Leaderboard
            </Link>
            <a href="/api/import/template.csv" className="btn btn-pill">
              Download CSV Template
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
