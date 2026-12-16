import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_WEIGHTS, computeScoreBreakdown, normalizeWeights } from '@shared/scoring';
import type { ScoredStudent, ScoringWeights, ShortlistSummary } from '@shared/types';
import { api } from '../api/client';

export function ScoringPage() {
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_WEIGHTS);
  const [students, setStudents] = useState<ScoredStudent[]>([]);
  const [shortlists, setShortlists] = useState<ShortlistSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [scoreRes, lbRes] = await Promise.all([
        api.getScoring(),
        api.getLeaderboard({ lens: 'custom' }),
      ]);
      setWeights(scoreRes.weights);
      setStudents(lbRes.students);
      setShortlists(lbRes.shortlists);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load scoring weights and shortlists.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const normalized = useMemo(() => normalizeWeights(weights), [weights]);

  const previewTop = useMemo(() => {
    return [...students]
      .map((s) => ({
        student: s,
        previewScore: computeScoreBreakdown(s, normalized).compositeScore,
      }))
      .sort((a, b) => b.previewScore - a.previewScore)
      .slice(0, 6);
  }, [students, normalized]);

  const handleSaveWeights = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.updateScoring(weights);
      setWeights(res.weights);
      setNotice({
        kind: 'success',
        text: 'Saved custom institution scoring weights. Select "Institution Custom" on the leaderboard to rank with them.',
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save weights.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateShortlist = async (e: FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    setNotice(null);
    try {
      await api.createShortlist(newListName.trim(), newListDesc.trim());
      setNewListName('');
      setNewListDesc('');
      setNotice({ kind: 'success', text: 'Created shortlist cohort.' });
      await loadData();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to create shortlist.',
      });
    }
  };

  const handleDeleteShortlist = async (id: string) => {
    await api.deleteShortlist(id);
    await loadData();
  };

  const handleRemoveMember = async (shortlistId: string, studentId: string) => {
    await api.toggleShortlist(shortlistId, studentId);
    await loadData();
  };

  if (loading && students.length === 0) {
    return (
      <div className="state-panel" role="status">
        <p style={{ margin: 0, fontWeight: 600 }}>Loading scoring configuration and shortlists...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="state-panel state-panel-error" role="alert">
        <p style={{ margin: 0, fontWeight: 600 }}>Unable to load scoring configuration</p>
        <p style={{ margin: 0 }}>{loadError}</p>
        <button type="button" className="btn" onClick={() => void loadData()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Scoring Weights &amp; Placement Shortlists</h1>
          <p className="page-subtitle">
            Calibrate how your college weighs academics, coding platforms, assessments,
            extracurriculars, and social reach, and manage candidate shortlists.
          </p>
        </div>
        <Link to="/leaderboard?lens=custom" className="btn btn-primary">
          Open Leaderboard With Custom Weights
        </Link>
      </div>

      {notice && (
        <div
          className={`alert-inline ${notice.kind === 'success' ? 'alert-success' : 'alert-error'}`}
          role="status"
        >
          {notice.text}
        </div>
      )}

      <div className="domain-grid">
        {/* Weights Editor */}
        <section className="surface" aria-label="Institution Composite Weights">
          <h2 className="section-heading">Custom Composite Weighting</h2>
          <p className="student-meta" style={{ margin: '0 0 1rem' }}>
            Enter relative points across the five domains; Orbit normalizes totals to 100%.
          </p>

          <form onSubmit={handleSaveWeights} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {(
              [
                ['academics', 'Academics (CGPA, SGPA, Attendance, Backlogs)'],
                ['coding', 'Coding Platforms (GitHub, LeetCode, Codeforces, HackerRank)'],
                ['tests', 'Tests & Assessments (Test Avg, Core CS, Aptitude)'],
                ['extracurricular', 'Extracurriculars (Hackathons, Clubs, Research)'],
                ['social', 'Social Reach (Instagram, LinkedIn, X, YouTube)'],
              ] as Array<[keyof ScoringWeights, string]>
            ).map(([key, label]) => (
              <div key={key} className="field-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="field-label" htmlFor={`weight-${key}`}>
                    {label}
                  </label>
                  <span className="mono tabular" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                    {normalized[key].toFixed(1)}%
                  </span>
                </div>
                <input
                  id={`weight-${key}`}
                  type="number"
                  min="0"
                  max="100"
                  className="field-input"
                  value={weights[key]}
                  onChange={(e) =>
                    setWeights((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
            ))}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Institution Weights'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setWeights({ ...DEFAULT_WEIGHTS })}
              >
                Reset to 25 / 35 / 15 / 15 / 10
              </button>
            </div>
          </form>

          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-hairline)' }}>
            <h3 style={{ margin: '0 0 0.6rem', fontSize: '0.95rem' }}>
              Live Top 6 Rank Preview Under Current Inputs
            </h3>
            {previewTop.length === 0 ? (
              <p className="student-meta">No students available to preview.</p>
            ) : (
              <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }} className="tabular">
                {previewTop.map(({ student, previewScore }) => (
                  <li key={student.id}>
                    <Link to={`/students/${student.id}`} className="student-name-link">
                      {student.fullName}
                    </Link>{' '}
                    <span className="student-meta">
                      ({student.department}): <strong>{previewScore.toFixed(1)}</strong>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        {/* Shortlists */}
        <section className="surface" aria-label="Placement Shortlists">
          <h2 className="section-heading">Shortlist Cohorts</h2>
          <p className="student-meta" style={{ margin: '0 0 1rem' }}>
            Group filtered candidates for placement drives, faculty review, or fellowship awards.
          </p>

          <form onSubmit={handleCreateShortlist} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.25rem' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="new-sl-name">
                New Shortlist Name
              </label>
              <input
                id="new-sl-name"
                className="field-input"
                placeholder="e.g. Spring Backend Engineering Drive"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="new-sl-desc">
                Criteria / Description
              </label>
              <input
                id="new-sl-desc"
                className="field-input"
                placeholder="e.g. CGPA >= 8.5, 0 backlogs, GitHub + LeetCode verified"
                value={newListDesc}
                onChange={(e) => setNewListDesc(e.target.value)}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary">
                Create Shortlist
              </button>
            </div>
          </form>

          {shortlists.length === 0 ? (
            <p className="student-meta">No shortlists created yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {shortlists.map((sl) => {
                const members = sl.memberIds
                  .map((mid) => students.find((s) => s.id === mid))
                  .filter((s): s is ScoredStudent => Boolean(s));

                return (
                  <div key={sl.id} className="recessed">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div>
                        <strong>{sl.name}</strong>
                        <div className="student-meta">{sl.description || 'No description'}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <Link
                          to={`/leaderboard?shortlistId=${encodeURIComponent(sl.id)}`}
                          className="btn btn-compact"
                        >
                          Filter ({members.length})
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger btn-compact"
                          onClick={() => void handleDeleteShortlist(sl.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {members.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.65rem' }}>
                        {members.map((m) => (
                          <span
                            key={m.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.2rem 0.5rem',
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-control)',
                              borderRadius: 'var(--radius-xs)',
                              fontSize: '0.8rem',
                            }}
                          >
                            <Link to={`/students/${m.id}`} className="student-name-link">
                              {m.fullName}
                            </Link>
                            <button
                              type="button"
                              aria-label={`Remove ${m.fullName} from ${sl.name}`}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--ink-secondary)',
                                padding: '0 0.2rem',
                                fontWeight: 700,
                              }}
                              onClick={() => void handleRemoveMember(sl.id, m.id)}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
