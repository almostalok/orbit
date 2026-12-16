import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type {
  ExtracurricularActivity,
  PlacementStatus,
  StudentDetailResponse,
  TestResult,
} from '@shared/types';
import { api } from '../api/client';
import { StudentGrowthChart } from '../components/StudentGrowthChart';
import { formatCompactNumber, formatDelta, getInitials, statusClass } from '../utils/format';

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Add Test Form
  const [testName, setTestName] = useState('');
  const [testCat, setTestCat] = useState<TestResult['category']>('Coding Assessment');
  const [testScore, setTestScore] = useState('');
  const [testMax, setTestMax] = useState('100');
  const [testDate, setTestDate] = useState('2026-12-16');

  // Add Activity Form
  const [actTitle, setActTitle] = useState('');
  const [actCat, setActCat] = useState<ExtracurricularActivity['category']>('Hackathon');
  const [actRole, setActRole] = useState('');
  const [actPoints, setActPoints] = useState('25');
  const [actDate, setActDate] = useState('2026-12-16');
  const [actNotes, setActNotes] = useState('');

  // Snapshot Checkpoint Form
  const [snapPeriod, setSnapPeriod] = useState('');

  // Edit Handles & Socials Toggle
  const [editingProfiles, setEditingProfiles] = useState(false);
  const [ghUser, setGhUser] = useState('');
  const [lcUser, setLcUser] = useState('');
  const [cfHandle, setCfHandle] = useState('');
  const [igHandle, setIgHandle] = useState('');
  const [igFollowers, setIgFollowers] = useState('0');
  const [liFollowers, setLiFollowers] = useState('0');
  const [xHandle, setXHandle] = useState('');
  const [xFollowers, setXFollowers] = useState('0');
  const [ytSubscribers, setYtSubscribers] = useState('0');
  const [cgpaEdit, setCgpaEdit] = useState('0');
  const [backlogsEdit, setBacklogsEdit] = useState('0');

  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStudent(id);
      setDetail(res);
      const s = res.student;
      setGhUser(s.githubUsername);
      setLcUser(s.leetcodeUsername);
      setCfHandle(s.codeforcesHandle);
      setIgHandle(s.instagramHandle);
      setIgFollowers(String(s.instagramFollowers));
      setLiFollowers(String(s.linkedinFollowers));
      setXHandle(s.xHandle);
      setXFollowers(String(s.xFollowers));
      setYtSubscribers(String(s.youtubeSubscribers));
      setCgpaEdit(String(s.cgpa));
      setBacklogsEdit(String(s.backlogs));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleSyncPlatforms = async () => {
    if (!id) return;
    setSyncing(true);
    setNotice(null);
    try {
      const res = await api.syncStudent(id);
      setDetail(res.detail);
      if (res.outcomes.length === 0) {
        setNotice({
          kind: 'error',
          text: 'No GitHub, LeetCode, or Codeforces handles configured on this profile.',
        });
      } else {
        const summary = res.outcomes.map((o) => `${o.platform}: ${o.message}`).join(' | ');
        const anyOk = res.outcomes.some((o) => o.status === 'success');
        setNotice({ kind: anyOk ? 'success' : 'error', text: summary });
      }
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Platform sync failed.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleStatusChange = async (nextStatus: PlacementStatus) => {
    if (!id) return;
    try {
      const updated = await api.updateStudent(id, { placementStatus: nextStatus });
      setDetail(updated);
      setNotice({ kind: 'success', text: `Placement status updated to ${nextStatus}.` });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  const handleAddTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !testName.trim() || !testScore) return;
    try {
      const updated = await api.addTestResult(id, {
        testName: testName.trim(),
        category: testCat,
        score: Number(testScore),
        maxScore: Number(testMax) || 100,
        percentile: Math.min(
          99.9,
          Math.round((Number(testScore) / (Number(testMax) || 100)) * 100),
        ),
        takenOn: testDate,
      });
      setDetail(updated);
      setTestName('');
      setTestScore('');
      setNotice({ kind: 'success', text: 'Test result logged and student test average updated.' });
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to log test.' });
    }
  };

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !actTitle.trim() || !actRole.trim()) return;
    try {
      const updated = await api.addActivity(id, {
        title: actTitle.trim(),
        category: actCat,
        role: actRole.trim(),
        impactPoints: Number(actPoints) || 15,
        verified: true,
        activityDate: actDate,
        notes: actNotes.trim(),
      });
      setDetail(updated);
      setActTitle('');
      setActRole('');
      setActNotes('');
      setNotice({
        kind: 'success',
        text: 'Extracurricular activity recorded and points updated.',
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to log activity.',
      });
    }
  };

  const handleAddSnapshot = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      const updated = await api.addSnapshot(id, {
        periodLabel: snapPeriod.trim() || undefined,
      });
      setDetail(updated);
      setSnapPeriod('');
      setNotice({ kind: 'success', text: 'Recorded new growth checkpoint in timeline.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save growth snapshot.',
      });
    }
  };

  const handleSaveProfiles = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      const updated = await api.updateStudent(id, {
        githubUsername: ghUser.trim(),
        leetcodeUsername: lcUser.trim(),
        codeforcesHandle: cfHandle.trim(),
        instagramHandle: igHandle.trim(),
        instagramFollowers: Number(igFollowers) || 0,
        linkedinFollowers: Number(liFollowers) || 0,
        xHandle: xHandle.trim(),
        xFollowers: Number(xFollowers) || 0,
        youtubeSubscribers: Number(ytSubscribers) || 0,
        cgpa: Number(cgpaEdit) || 0,
        backlogs: Number(backlogsEdit) || 0,
      });
      setDetail(updated);
      setEditingProfiles(false);
      setNotice({ kind: 'success', text: 'Updated handles, academics, and social follower counts.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile updates.',
      });
    }
  };

  const handleDeleteStudent = async () => {
    if (!id) return;
    try {
      await api.deleteStudent(id);
      navigate('/leaderboard');
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete student.',
      });
    }
  };

  if (loading && !detail) {
    return (
      <div className="state-panel" role="status">
        <p style={{ margin: 0, fontWeight: 600 }}>Loading student growth profile...</p>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="state-panel state-panel-error" role="alert">
        <p style={{ margin: 0, fontWeight: 600 }}>Unable to load student profile</p>
        <p style={{ margin: 0 }}>{error ?? 'Student record was not found.'}</p>
        <Link to="/leaderboard" className="btn">
          Back to Leaderboard
        </Link>
      </div>
    );
  }

  const { student, snapshots, testResults, activities, syncLogs } = detail;

  const lcTotal = Math.max(1, student.leetcodeSolved);
  const lcEasyPct = (student.leetcodeEasy / lcTotal) * 100;
  const lcMedPct = (student.leetcodeMedium / lcTotal) * 100;
  const lcHardPct = (student.leetcodeHard / lcTotal) * 100;

  return (
    <div>
      <div style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
        <Link to="/leaderboard" className="btn btn-compact">
          Back to Leaderboard
        </Link>
        <Link to={`/compare?ids=${encodeURIComponent(student.id)}`} className="btn btn-compact">
          Compare With Peers
        </Link>
      </div>

      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
          <span
            className="avatar-monogram"
            style={{ width: '56px', height: '56px', fontSize: '1.25rem' }}
            aria-hidden="true"
          >
            {getInitials(student.fullName)}
          </span>
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
              <h1 className="page-title" style={{ marginBottom: 0 }}>
                {student.fullName}
              </h1>
              {student.isSample && <span className="sample-tag">[SAMPLE PROFILE]</span>}
              <span className={`status-pill ${statusClass(student.placementStatus)}`}>
                {student.placementStatus}
              </span>
            </div>
            <p className="page-subtitle" style={{ marginTop: '0.3rem' }}>
              <span className="mono">{student.rollNumber}</span> | {student.department} | Class of{' '}
              {student.batchYear} (Sem {student.semester}) | {student.track} | Rank #
              {String(student.rank).padStart(2, '0')}
            </p>
            {student.bio && (
              <p style={{ margin: '0.45rem 0 0', fontSize: '0.92rem', maxWidth: '68ch' }}>
                {student.bio}
              </p>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <div className="field-group">
            <label className="sr-only" htmlFor="detail-placement-status">
              Placement Status
            </label>
            <select
              id="detail-placement-status"
              className="field-select"
              style={{ width: 'auto' }}
              value={student.placementStatus}
              onChange={(e) => void handleStatusChange(e.target.value as PlacementStatus)}
            >
              <option value="Available">Available</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Placed">Placed</option>
              <option value="Higher Studies">Higher Studies</option>
            </select>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => setEditingProfiles((v) => !v)}
            aria-expanded={editingProfiles}
          >
            {editingProfiles ? 'Close Editor' : 'Edit Handles & Metrics'}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={syncing}
            onClick={() => void handleSyncPlatforms()}
          >
            {syncing ? 'Syncing Live APIs...' : 'Sync Live Coding APIs'}
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`alert-inline ${notice.kind === 'success' ? 'alert-success' : 'alert-error'}`}
          role="status"
        >
          {notice.text}
        </div>
      )}

      {editingProfiles && (
        <section className="surface" style={{ marginBottom: '1.5rem' }} aria-label="Edit Student Metrics">
          <h2 className="section-heading">Update Handles, Academics &amp; Social Reach</h2>
          <form onSubmit={handleSaveProfiles} style={{ marginTop: '0.85rem' }}>
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="edit-gh">
                  GitHub Username
                </label>
                <input
                  id="edit-gh"
                  className="field-input"
                  value={ghUser}
                  onChange={(e) => setGhUser(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-lc">
                  LeetCode Username
                </label>
                <input
                  id="edit-lc"
                  className="field-input"
                  value={lcUser}
                  onChange={(e) => setLcUser(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-cf">
                  Codeforces Handle
                </label>
                <input
                  id="edit-cf"
                  className="field-input"
                  value={cfHandle}
                  onChange={(e) => setCfHandle(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-cgpa">
                  CGPA
                </label>
                <input
                  id="edit-cgpa"
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  className="field-input"
                  value={cgpaEdit}
                  onChange={(e) => setCgpaEdit(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-backlogs">
                  Active Backlogs
                </label>
                <input
                  id="edit-backlogs"
                  type="number"
                  min="0"
                  className="field-input"
                  value={backlogsEdit}
                  onChange={(e) => setBacklogsEdit(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-ig-handle">
                  Instagram Handle
                </label>
                <input
                  id="edit-ig-handle"
                  className="field-input"
                  value={igHandle}
                  onChange={(e) => setIgHandle(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-ig-count">
                  Instagram Followers
                </label>
                <input
                  id="edit-ig-count"
                  type="number"
                  min="0"
                  className="field-input"
                  value={igFollowers}
                  onChange={(e) => setIgFollowers(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-li-count">
                  LinkedIn Followers
                </label>
                <input
                  id="edit-li-count"
                  type="number"
                  min="0"
                  className="field-input"
                  value={liFollowers}
                  onChange={(e) => setLiFollowers(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-x-handle">
                  X Handle
                </label>
                <input
                  id="edit-x-handle"
                  className="field-input"
                  value={xHandle}
                  onChange={(e) => setXHandle(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-x-count">
                  X Followers
                </label>
                <input
                  id="edit-x-count"
                  type="number"
                  min="0"
                  className="field-input"
                  value={xFollowers}
                  onChange={(e) => setXFollowers(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-yt-count">
                  YouTube Subscribers
                </label>
                <input
                  id="edit-yt-count"
                  type="number"
                  min="0"
                  className="field-input"
                  value={ytSubscribers}
                  onChange={(e) => setYtSubscribers(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="btn" onClick={() => setEditingProfiles(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Top Grid: Composite Index Breakdown + Longitudinal Trajectory Chart */}
      <div className="profile-top-grid">
        <section className="surface-summary" aria-label="Score Breakdown">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div>
              <div className="student-meta">Composite Talent Score</div>
              <div
                className="tabular"
                style={{ fontFamily: 'var(--font-serif)', fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.1 }}
              >
                {student.scores.compositeScore.toFixed(1)}
                <span style={{ fontSize: '1rem', color: 'var(--ink-secondary)', fontWeight: 400 }}>
                  {' '}
                  / 100
                </span>
              </div>
            </div>
            <div className="tabular" style={{ textAlign: 'right' }}>
              <div className="student-meta">Term Growth</div>
              <span
                className={
                  student.growthDelta > 0
                    ? 'delta-up'
                    : student.growthDelta < 0
                      ? 'delta-down'
                      : 'delta-flat'
                }
                style={{ fontSize: '1.15rem' }}
              >
                {formatDelta(student.growthDelta)}
              </span>
            </div>
          </div>

          <div className="subscore-list tabular">
            {[
              { label: 'Academics', value: student.scores.academicsIndex },
              { label: 'Coding', value: student.scores.codingIndex },
              { label: 'Tests', value: student.scores.testsIndex },
              { label: 'Extracurricular', value: student.scores.extracurricularIndex },
              { label: 'Social Reach', value: student.scores.socialIndex },
            ].map((row) => (
              <div key={row.label} className="subscore-row">
                <span>{row.label}</span>
                <div className="subscore-track" aria-hidden="true">
                  <div className="subscore-fill" style={{ width: `${row.value}%` }} />
                </div>
                <strong style={{ textAlign: 'right' }}>{row.value.toFixed(1)}</strong>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddSnapshot}
            style={{
              marginTop: '1.25rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-hairline)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'flex-end',
            }}
          >
            <div className="field-group" style={{ flex: '1 1 160px' }}>
              <label className="field-label" htmlFor="snap-period">
                Snapshot Label
              </label>
              <input
                id="snap-period"
                className="field-input"
                placeholder={`e.g. Sem ${student.semester} Final`}
                value={snapPeriod}
                onChange={(e) => setSnapPeriod(e.target.value)}
              />
            </div>
            <button type="submit" className="btn">
              Record Growth Checkpoint
            </button>
          </form>
        </section>

        <section className="surface-summary" aria-label="Growth Timeline">
          <StudentGrowthChart snapshots={snapshots} />
        </section>
      </div>

      {/* 4 Domain Ledgers */}
      <div className="domain-grid">
        {/* 1. Coding Platforms */}
        <section className="surface" aria-label="Coding Platforms">
          <h2 className="section-heading">Coding Platforms</h2>
          <p className="student-meta" style={{ margin: '0 0 1rem' }}>
            GitHub repositories, LeetCode problem difficulty split, and competitive ratings.
          </p>

          <div className="form-grid-2 tabular" style={{ marginBottom: '1rem' }}>
            <div className="recessed">
              <div className="student-meta">GitHub ({student.githubUsername ? `@${student.githubUsername}` : 'Not linked'})</div>
              <div style={{ fontWeight: 700, fontSize: '1.15rem', marginTop: '0.2rem' }}>
                {student.githubCommits90d} commits (90d)
              </div>
              <div className="student-meta">
                {student.githubRepos} repos | {student.githubStars} stars | {student.githubFollowers}{' '}
                followers
              </div>
              {student.githubTopLanguages.length > 0 && (
                <div className="lang-list" style={{ marginTop: '0.45rem' }}>
                  {student.githubTopLanguages.map((lang) => (
                    <span key={lang} className="lang-tag">
                      {lang}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="recessed">
              <div className="student-meta">
                LeetCode ({student.leetcodeUsername || 'Not linked'})
              </div>
              <div style={{ fontWeight: 700, fontSize: '1.15rem', marginTop: '0.2rem' }}>
                {student.leetcodeSolved} solved
              </div>
              <div className="student-meta">
                E {student.leetcodeEasy} / M {student.leetcodeMedium} / H {student.leetcodeHard}
              </div>
              <div
                style={{
                  display: 'flex',
                  height: '7px',
                  borderRadius: '4px',
                  overflow: 'hidden',
                  marginTop: '0.45rem',
                  background: 'var(--bg-surface)',
                }}
                aria-hidden="true"
              >
                <div style={{ width: `${lcEasyPct}%`, background: 'var(--status-success)' }} />
                <div style={{ width: `${lcMedPct}%`, background: 'var(--status-caution)' }} />
                <div style={{ width: `${lcHardPct}%`, background: 'var(--accent)' }} />
              </div>
              <div className="student-meta" style={{ marginTop: '0.3rem' }}>
                Contest Rating: {student.leetcodeContestRating || 'Unrated'}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.6rem' }} className="tabular">
            <div className="recessed" style={{ padding: '0.65rem 0.8rem' }}>
              <div className="student-meta">Codeforces</div>
              <div style={{ fontWeight: 600 }}>
                {student.codeforcesRating > 0 ? student.codeforcesRating : 'Unrated'}
              </div>
              <div className="student-meta">{student.codeforcesHandle || 'No handle'}</div>
            </div>
            <div className="recessed" style={{ padding: '0.65rem 0.8rem' }}>
              <div className="student-meta">CodeChef</div>
              <div style={{ fontWeight: 600 }}>
                {student.codechefRating > 0 ? student.codechefRating : 'Unrated'}
              </div>
              <div className="student-meta">{student.codechefHandle || 'No handle'}</div>
            </div>
            <div className="recessed" style={{ padding: '0.65rem 0.8rem' }}>
              <div className="student-meta">HackerRank</div>
              <div style={{ fontWeight: 600 }}>{student.hackerrankBadges} badges</div>
              <div className="student-meta">{student.hackerrankHandle || 'No handle'}</div>
            </div>
            <div className="recessed" style={{ padding: '0.65rem 0.8rem' }}>
              <div className="student-meta">Kaggle</div>
              <div style={{ fontWeight: 600 }}>{student.kaggleTier || 'None'}</div>
              <div className="student-meta">{student.kaggleHandle || 'No handle'}</div>
            </div>
          </div>
        </section>

        {/* 2. Social Reach & Audience */}
        <section className="surface" aria-label="Social Media Reach">
          <h2 className="section-heading">Social Reach &amp; Community Audience</h2>
          <p className="student-meta" style={{ margin: '0 0 1rem' }}>
            Follower footprint across Instagram, LinkedIn, X, and YouTube.
          </p>

          <div className="recessed tabular" style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="student-meta">Total Combined Followers</div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700 }}>
                {student.totalSocialFollowers.toLocaleString()}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="student-meta">Social Index Score</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent)' }}>
                {student.scores.socialIndex.toFixed(1)} / 100
              </div>
            </div>
          </div>

          <div className="form-grid-2 tabular">
            <div className="recessed" style={{ padding: '0.75rem 0.9rem' }}>
              <div className="student-meta">Instagram</div>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                {formatCompactNumber(student.instagramFollowers)}
              </div>
              <div className="student-meta mono">
                {student.instagramHandle ? `@${student.instagramHandle}` : 'Not linked'}
              </div>
            </div>
            <div className="recessed" style={{ padding: '0.75rem 0.9rem' }}>
              <div className="student-meta">LinkedIn</div>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                {formatCompactNumber(student.linkedinFollowers)}
              </div>
              <div className="student-meta">{student.linkedinUrl || 'Not linked'}</div>
            </div>
            <div className="recessed" style={{ padding: '0.75rem 0.9rem' }}>
              <div className="student-meta">X / Twitter</div>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                {formatCompactNumber(student.xFollowers)}
              </div>
              <div className="student-meta mono">
                {student.xHandle ? `@${student.xHandle}` : 'Not linked'}
              </div>
            </div>
            <div className="recessed" style={{ padding: '0.75rem 0.9rem' }}>
              <div className="student-meta">YouTube</div>
              <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                {formatCompactNumber(student.youtubeSubscribers)}
              </div>
              <div className="student-meta">{student.youtubeHandle || 'Not linked'}</div>
            </div>
          </div>
        </section>

        {/* 3. Academics & Test Results */}
        <section className="surface" aria-label="Academics and Test Results">
          <h2 className="section-heading">Academics &amp; Assessment Log</h2>
          <div className="recessed tabular" style={{ margin: '0.75rem 0 1rem', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
            <div>
              <div className="student-meta">CGPA</div>
              <strong>{student.cgpa.toFixed(2)}</strong>
            </div>
            <div>
              <div className="student-meta">Latest SGPA</div>
              <strong>{student.sgpaLatest.toFixed(2)}</strong>
            </div>
            <div>
              <div className="student-meta">Attendance</div>
              <strong>{student.attendancePct}%</strong>
            </div>
            <div>
              <div className="student-meta">Backlogs</div>
              <strong style={{ color: student.backlogs > 0 ? 'var(--status-error)' : 'inherit' }}>
                {student.backlogs}
              </strong>
            </div>
          </div>

          {testResults.length === 0 ? (
            <p className="student-meta">No individual test scores logged yet.</p>
          ) : (
            <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Assessment</th>
                    <th>Category</th>
                    <th>Score</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {testResults.map((t) => (
                    <tr key={t.id}>
                      <td>{t.testName}</td>
                      <td className="student-meta">{t.category}</td>
                      <td>
                        <strong>
                          {t.score}/{t.maxScore}
                        </strong>{' '}
                        <span className="student-meta">({t.percentile}%ile)</span>
                      </td>
                      <td className="student-meta">{t.takenOn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <form
            onSubmit={handleAddTest}
            style={{
              paddingTop: '0.85rem',
              borderTop: '1px solid var(--border-hairline)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
            }}
          >
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="new-test-name">
                  Add Test / Exam
                </label>
                <input
                  id="new-test-name"
                  className="field-input"
                  placeholder="Exam or test name"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="new-test-cat">
                  Category
                </label>
                <select
                  id="new-test-cat"
                  className="field-select"
                  value={testCat}
                  onChange={(e) => setTestCat(e.target.value as TestResult['category'])}
                >
                  <option value="Academic Exam">Academic Exam</option>
                  <option value="Coding Assessment">Coding Assessment</option>
                  <option value="Aptitude">Aptitude</option>
                  <option value="System Design">System Design</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'flex-end' }}>
              <div className="field-group" style={{ flex: '1 1 90px' }}>
                <label className="field-label" htmlFor="new-test-score">
                  Score
                </label>
                <input
                  id="new-test-score"
                  type="number"
                  className="field-input"
                  placeholder="88"
                  value={testScore}
                  onChange={(e) => setTestScore(e.target.value)}
                  required
                />
              </div>
              <div className="field-group" style={{ flex: '1 1 90px' }}>
                <label className="field-label" htmlFor="new-test-max">
                  Max Score
                </label>
                <input
                  id="new-test-max"
                  type="number"
                  min="1"
                  className="field-input"
                  value={testMax}
                  onChange={(e) => setTestMax(e.target.value)}
                  required
                />
              </div>
              <div className="field-group" style={{ flex: '1 1 130px' }}>
                <label className="field-label" htmlFor="new-test-date">
                  Date
                </label>
                <input
                  id="new-test-date"
                  type="date"
                  className="field-input"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                />
              </div>
              <button type="submit" className="btn">
                Log Score
              </button>
            </div>
          </form>
        </section>

        {/* 4. Extracurricular Activities */}
        <section className="surface" aria-label="Extracurricular Activities">
          <h2 className="section-heading">Extracurricular Activities</h2>
          <p className="student-meta" style={{ margin: '0 0 0.85rem' }}>
            {student.extracurricularPoints} total points | {student.hackathonsCount} hackathons |{' '}
            {student.publicationsCount} publications
          </p>

          {activities.length === 0 ? (
            <p className="student-meta">No extracurricular entries logged yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem' }}>
              {activities.map((a) => (
                <div key={a.id} className="recessed" style={{ padding: '0.75rem 0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <strong>{a.title}</strong>
                    <span className="tabular" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                      +{a.impactPoints} pts
                    </span>
                  </div>
                  <div className="student-meta">
                    {a.category} | {a.role} | {a.activityDate} {a.verified ? '| Verified' : ''}
                  </div>
                  {a.notes && (
                    <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>{a.notes}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddActivity}
            style={{
              paddingTop: '0.85rem',
              borderTop: '1px solid var(--border-hairline)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
            }}
          >
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="act-title">
                  Activity / Achievement Title
                </label>
                <input
                  id="act-title"
                  className="field-input"
                  placeholder="e.g. Regional Robotics Finals"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="act-cat">
                  Category
                </label>
                <select
                  id="act-cat"
                  className="field-select"
                  value={actCat}
                  onChange={(e) =>
                    setActCat(e.target.value as ExtracurricularActivity['category'])
                  }
                >
                  <option value="Hackathon">Hackathon</option>
                  <option value="Club Leadership">Club Leadership</option>
                  <option value="Research Paper">Research Paper</option>
                  <option value="Open Source">Open Source</option>
                  <option value="Sports / Cultural">Sports / Cultural</option>
                  <option value="Community">Community</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="act-role">
                  Role / Outcome
                </label>
                <input
                  id="act-role"
                  className="field-input"
                  placeholder="e.g. Winner / Club Lead"
                  value={actRole}
                  onChange={(e) => setActRole(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="act-pts">
                  Impact Points
                </label>
                <input
                  id="act-pts"
                  type="number"
                  min="1"
                  className="field-input"
                  value={actPoints}
                  onChange={(e) => setActPoints(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div className="field-group" style={{ flex: '1 1 220px' }}>
                <label className="field-label" htmlFor="act-notes">
                  Notes (optional)
                </label>
                <input
                  id="act-notes"
                  className="field-input"
                  placeholder="Brief evidence or outcome note"
                  value={actNotes}
                  onChange={(e) => setActNotes(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="act-date">
                  Date
                </label>
                <input
                  id="act-date"
                  type="date"
                  className="field-input"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                />
              </div>
              <button type="submit" className="btn">
                Log Activity
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Sync Audit History & Record Management */}
      <section className="surface" aria-label="Platform Sync Audit Log">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div>
            <h2 className="section-heading" style={{ margin: 0 }}>
              Sync &amp; Activity Audit Trail
            </h2>
            <span className="student-meta">
              Last live platform sync: {student.lastSyncedAt ? new Date(student.lastSyncedAt).toLocaleString() : 'Never'}
            </span>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              className="btn btn-danger btn-compact"
              onClick={() => setConfirmDelete(true)}
            >
              Remove Student Record
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="student-meta">Confirm removal?</span>
              <button
                type="button"
                className="btn btn-danger btn-compact"
                onClick={() => void handleDeleteStudent()}
              >
                Yes, Delete Permanently
              </button>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {syncLogs.length === 0 ? (
          <p className="student-meta">No sync events recorded yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ fontWeight: 600 }}>{log.platform}</td>
                    <td>
                      <span
                        className={`status-pill ${log.status === 'success' ? 'status-available' : 'status-higher'}`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td>{log.details}</td>
                    <td className="student-meta tabular">
                      {new Date(log.syncedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
