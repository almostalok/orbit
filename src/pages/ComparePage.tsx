import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ScoredStudent } from '@shared/types';
import { api } from '../api/client';
import { formatCompactNumber, formatDelta, getInitials } from '../utils/format';

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allStudents, setAllStudents] = useState<ScoredStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedIds = useMemo(() => {
    const raw = searchParams.get('ids') ?? '';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
  }, [searchParams]);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLeaderboard({ sortBy: 'composite', sortDir: 'desc' });
      setAllStudents(res.students);
      if (selectedIds.length === 0 && res.students.length >= 2) {
        setSearchParams(
          { ids: res.students.slice(0, 3).map((s) => s.id).join(',') },
          { replace: true },
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load candidates.');
    } finally {
      setLoading(false);
    }
  }, [selectedIds.length, setSearchParams]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  const compared = useMemo(
    () =>
      selectedIds
        .map((id) => allStudents.find((s) => s.id === id))
        .filter((s): s is ScoredStudent => Boolean(s)),
    [allStudents, selectedIds],
  );

  const toggleCandidate = (id: string) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : selectedIds.length >= 4
        ? [...selectedIds.slice(1), id]
        : [...selectedIds, id];
    setSearchParams(next.length > 0 ? { ids: next.join(',') } : {});
  };

  if (loading && allStudents.length === 0) {
    return (
      <div className="state-panel" role="status">
        <p style={{ margin: 0, fontWeight: 600 }}>Loading candidate comparison matrix...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-panel state-panel-error" role="alert">
        <p style={{ margin: 0, fontWeight: 600 }}>Unable to load comparison data</p>
        <p style={{ margin: 0 }}>{error}</p>
        <button type="button" className="btn" onClick={() => void loadCandidates()}>
          Retry
        </button>
      </div>
    );
  }

  const metricRows: Array<{
    label: string;
    getVal: (s: ScoredStudent) => number;
    format: (s: ScoredStudent) => string;
    lowerIsBetter?: boolean;
  }> = [
    {
      label: 'Composite Score',
      getVal: (s) => s.scores.compositeScore,
      format: (s) => `${s.scores.compositeScore.toFixed(1)} / 100`,
    },
    {
      label: 'Term Growth Delta',
      getVal: (s) => s.growthDelta,
      format: (s) => formatDelta(s.growthDelta),
    },
    {
      label: 'CGPA',
      getVal: (s) => s.cgpa,
      format: (s) => s.cgpa.toFixed(2),
    },
    {
      label: 'Avg Test Score',
      getVal: (s) => s.avgTestScore,
      format: (s) => `${s.avgTestScore.toFixed(1)}%`,
    },
    {
      label: 'Active Backlogs',
      getVal: (s) => s.backlogs,
      format: (s) => String(s.backlogs),
      lowerIsBetter: true,
    },
    {
      label: 'GitHub Commits (90d)',
      getVal: (s) => s.githubCommits90d,
      format: (s) => `${s.githubCommits90d} (${s.githubStars}★)`,
    },
    {
      label: 'LeetCode Solved',
      getVal: (s) => s.leetcodeSolved,
      format: (s) => `${s.leetcodeSolved} (${s.leetcodeHard} Hard)`,
    },
    {
      label: 'Codeforces Rating',
      getVal: (s) => s.codeforcesRating,
      format: (s) => (s.codeforcesRating > 0 ? String(s.codeforcesRating) : 'Unrated'),
    },
    {
      label: 'Extracurricular Points',
      getVal: (s) => s.extracurricularPoints,
      format: (s) => `${s.extracurricularPoints} pts (${s.hackathonsCount} hacks)`,
    },
    {
      label: 'Instagram Followers',
      getVal: (s) => s.instagramFollowers,
      format: (s) => formatCompactNumber(s.instagramFollowers),
    },
    {
      label: 'Total Social Reach',
      getVal: (s) => s.totalSocialFollowers,
      format: (s) => formatCompactNumber(s.totalSocialFollowers),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Side-by-Side Candidate Comparison</h1>
          <p className="page-subtitle">
            Examine up to 4 candidates simultaneously across academic consistency, coding depth,
            activities, and social reach.
          </p>
        </div>
        <Link to="/leaderboard" className="btn">
          Back to Leaderboard
        </Link>
      </div>

      {/* Candidate Picker */}
      <section className="surface" style={{ marginBottom: '1.25rem' }} aria-label="Select Candidates">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
          <span className="field-label">Select Candidates to Compare ({compared.length}/4)</span>
          {selectedIds.length > 0 && (
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => setSearchParams({})}
            >
              Clear All
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {allStudents.map((stu) => {
            const active = selectedIds.includes(stu.id);
            return (
              <button
                key={stu.id}
                type="button"
                className="lens-btn"
                style={{ minHeight: '38px', padding: '0.3rem 0.7rem', fontSize: '0.82rem' }}
                aria-pressed={active}
                onClick={() => toggleCandidate(stu.id)}
              >
                {stu.fullName} ({stu.rollNumber})
              </button>
            );
          })}
        </div>
      </section>

      {compared.length === 0 ? (
        <div className="state-panel">
          <p style={{ margin: 0, fontWeight: 600 }}>No candidates selected for comparison</p>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
            Choose up to 4 students above or select rows directly on the leaderboard.
          </p>
        </div>
      ) : (
        <div className="table-wrap" style={{ display: 'block' }}>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Metric</th>
                {compared.map((stu) => (
                  <th key={stu.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="avatar-monogram" style={{ width: '32px', height: '32px', fontSize: '0.8rem' }} aria-hidden="true">
                        {getInitials(stu.fullName)}
                      </span>
                      <div>
                        <Link to={`/students/${stu.id}`} className="student-name-link">
                          {stu.fullName}
                        </Link>
                        <div className="student-meta">
                          #{stu.rank} | {stu.department} &apos;{String(stu.batchYear).slice(-2)}
                        </div>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular">
              {metricRows.map((row) => {
                const values = compared.map((c) => row.getVal(c));
                const targetBest = row.lowerIsBetter ? Math.min(...values) : Math.max(...values);

                return (
                  <tr key={row.label}>
                    <td style={{ fontWeight: 600 }}>{row.label}</td>
                    {compared.map((stu) => {
                      const val = row.getVal(stu);
                      const isBest = compared.length > 1 && val === targetBest;
                      return (
                        <td
                          key={stu.id}
                          style={{
                            fontWeight: isBest ? 700 : 400,
                            color: isBest ? 'var(--accent)' : 'var(--ink-primary)',
                          }}
                        >
                          {row.format(stu)}
                          {isBest ? ' (Lead)' : ''}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
