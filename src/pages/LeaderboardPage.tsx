import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TALENT_LENSES } from '@shared/scoring';
import type {
  LeaderboardFilters,
  LeaderboardResponse,
  PlacementStatus,
  SortField,
  TalentLensId,
} from '@shared/types';
import { api, buildLeaderboardQuery } from '../api/client';
import { AddStudentModal } from '../components/AddStudentModal';
import { SampleBanner } from '../components/SampleBanner';
import { formatCompactNumber, formatDelta, getInitials, statusClass } from '../utils/format';

function filtersFromSearchParams(params: URLSearchParams): LeaderboardFilters {
  const numOpt = (key: string): number | undefined => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  };

  return {
    search: params.get('search') ?? '',
    department: params.get('department') ?? 'all',
    batchYear: params.get('batchYear') ? Number(params.get('batchYear')) : 'all',
    placementStatus: (params.get('placementStatus') as PlacementStatus | 'all') ?? 'all',
    track: params.get('track') ?? 'all',
    language: params.get('language') ?? 'all',
    dataSource:
      params.get('dataSource') === 'real' || params.get('dataSource') === 'sample'
        ? (params.get('dataSource') as 'real' | 'sample')
        : 'all',
    shortlistId: params.get('shortlistId') ?? 'all',
    zeroBacklogsOnly: params.get('zeroBacklogsOnly') === 'true',
    minCgpa: numOpt('minCgpa'),
    minTestAvg: numOpt('minTestAvg'),
    minLeetcode: numOpt('minLeetcode'),
    minGithubCommits: numOpt('minGithubCommits'),
    minCodeforces: numOpt('minCodeforces'),
    minExtracurricular: numOpt('minExtracurricular'),
    minInstagramFollowers: numOpt('minInstagramFollowers'),
    minTotalSocial: numOpt('minTotalSocial'),
    lens: (params.get('lens') as TalentLensId) || 'balanced',
    sortBy: (params.get('sortBy') as SortField) || 'composite',
    sortDir: params.get('sortDir') === 'asc' ? 'asc' : 'desc',
  };
}

export function LeaderboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<LeaderboardFilters>(() =>
    filtersFromSearchParams(searchParams),
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [datasetBusy, setDatasetBusy] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetShortlistId, setTargetShortlistId] = useState<string>('');
  const [shortlistFeedback, setShortlistFeedback] = useState<string | null>(null);

  // Sync URL query params cleanly when filters change
  useEffect(() => {
    const qs = buildLeaderboardQuery(filters);
    setSearchParams(new URLSearchParams(qs), { replace: true });
  }, [filters, setSearchParams]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.getLeaderboard(filters);
      setData(response);
      setTargetShortlistId((prev) => prev || response.shortlists[0]?.id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leaderboard data.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const updateFilter = <K extends keyof LeaderboardFilters>(
    key: K,
    value: LeaderboardFilters[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({
      lens: filters.lens ?? 'balanced',
      sortBy: 'composite',
      sortDir: 'desc',
      department: 'all',
      batchYear: 'all',
      placementStatus: 'all',
      track: 'all',
      language: 'all',
      dataSource: 'all',
      shortlistId: 'all',
      zeroBacklogsOnly: false,
      search: '',
    });
  };

  const activeCriteriaCount = useMemo(() => {
    let count = 0;
    if (filters.search?.trim()) count++;
    if (filters.department && filters.department !== 'all') count++;
    if (filters.batchYear && filters.batchYear !== 'all') count++;
    if (filters.placementStatus && filters.placementStatus !== 'all') count++;
    if (filters.track && filters.track !== 'all') count++;
    if (filters.language && filters.language !== 'all') count++;
    if (filters.dataSource && filters.dataSource !== 'all') count++;
    if (filters.shortlistId && filters.shortlistId !== 'all') count++;
    if (filters.zeroBacklogsOnly) count++;
    if (filters.minCgpa) count++;
    if (filters.minTestAvg) count++;
    if (filters.minLeetcode) count++;
    if (filters.minGithubCommits) count++;
    if (filters.minCodeforces) count++;
    if (filters.minExtracurricular) count++;
    if (filters.minInstagramFollowers) count++;
    if (filters.minTotalSocial) count++;
    return count;
  }, [filters]);

  const toggleSort = (field: SortField) => {
    setFilters((prev) => {
      if (prev.sortBy === field) {
        return { ...prev, sortDir: prev.sortDir === 'desc' ? 'asc' : 'desc' };
      }
      return { ...prev, sortBy: field, sortDir: 'desc' };
    });
  };

  const toggleSelectCandidate = (studentId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(studentId)) {
        return prev.filter((id) => id !== studentId);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), studentId];
      }
      return [...prev, studentId];
    });
  };

  const handleToggleShortlist = async (studentId: string, fullName: string) => {
    const slId = targetShortlistId || data?.shortlists[0]?.id;
    if (!slId) {
      setShortlistFeedback('Create a shortlist in Weights & Shortlists before pinning candidates.');
      return;
    }
    try {
      const res = await api.toggleShortlist(slId, studentId);
      const slName = data?.shortlists.find((s) => s.id === slId)?.name ?? 'Shortlist';
      setShortlistFeedback(
        res.member ? `Added ${fullName} to "${slName}".` : `Removed ${fullName} from "${slName}".`,
      );
      await loadLeaderboard();
    } catch (err) {
      setShortlistFeedback(err instanceof Error ? err.message : 'Unable to update shortlist.');
    }
  };

  const handleClearSample = async () => {
    setDatasetBusy(true);
    try {
      await api.clearSampleData();
      await loadLeaderboard();
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleRestoreSample = async () => {
    setDatasetBusy(true);
    try {
      await api.restoreSampleData();
      await loadLeaderboard();
    } finally {
      setDatasetBusy(false);
    }
  };

  const exportUrl = `/api/leaderboard/export.csv${
    buildLeaderboardQuery(filters) ? `?${buildLeaderboardQuery(filters)}` : ''
  }`;

  const renderSortIndicator = (field: SortField) => {
    if (filters.sortBy !== field) return '';
    return filters.sortDir === 'desc' ? ' (desc)' : ' (asc)';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Talent Examination Leaderboard</h1>
          <p className="page-subtitle">
            Monitor individual student growth and filter campus talent across coding platforms,
            semester academics, assessment scores, extracurricular impact, and social reach.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <a href={exportUrl} className="btn">
            Export Filtered CSV
          </a>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAddModalOpen(true)}
          >
            Register Student
          </button>
        </div>
      </div>

      {data && (
        <SampleBanner
          sampleCount={data.sampleCount}
          realCount={data.realCount}
          busy={datasetBusy}
          onClearSample={handleClearSample}
          onRestoreSample={handleRestoreSample}
        />
      )}

      {/* Talent Lens Selector */}
      <section aria-label="Scoring Lens Selection" style={{ marginBottom: '1rem' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '0.5rem',
          }}
        >
          <span className="field-label">Talent Examination Lens</span>
          {data && (
            <span className="student-meta tabular">
              Weights: Academics {Math.round(data.activeWeights.academics)}% | Coding{' '}
              {Math.round(data.activeWeights.coding)}% | Tests{' '}
              {Math.round(data.activeWeights.tests)}% | Extracurricular{' '}
              {Math.round(data.activeWeights.extracurricular)}% | Social{' '}
              {Math.round(data.activeWeights.social)}%{' '}
              <Link to="/scoring" style={{ color: 'var(--accent)', marginLeft: '0.35rem' }}>
                Edit custom weights
              </Link>
            </span>
          )}
        </div>

        <div className="lens-strip">
          {TALENT_LENSES.map((lens) => (
            <button
              key={lens.id}
              type="button"
              className="lens-btn"
              aria-pressed={(filters.lens ?? 'balanced') === lens.id}
              title={lens.description}
              onClick={() => updateFilter('lens', lens.id)}
            >
              {lens.label}
            </button>
          ))}
          <button
            type="button"
            className="lens-btn"
            aria-pressed={filters.lens === 'custom'}
            onClick={() => updateFilter('lens', 'custom')}
          >
            Institution Custom
          </button>
        </div>
      </section>

      {/* Multi-Facet Filter Rail */}
      <section className="filter-panel" aria-label="Leaderboard Filters">
        <div className="filter-primary-row">
          <div className="field-group">
            <label className="field-label" htmlFor="filter-search">
              Search Student, Handle, or Skill
            </label>
            <input
              id="filter-search"
              type="search"
              className="field-input"
              placeholder="Name, CS23B004, @github, Rust, Club..."
              value={filters.search ?? ''}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="filter-dept">
              Department
            </label>
            <select
              id="filter-dept"
              className="field-select"
              value={filters.department ?? 'all'}
              onChange={(e) => updateFilter('department', e.target.value)}
            >
              <option value="all">All Departments</option>
              {(data?.departments ?? []).map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="filter-batch">
              Batch Year
            </label>
            <select
              id="filter-batch"
              className="field-select"
              value={String(filters.batchYear ?? 'all')}
              onChange={(e) =>
                updateFilter('batchYear', e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
            >
              <option value="all">All Batches</option>
              {(data?.batchYears ?? []).map((yr) => (
                <option key={yr} value={String(yr)}>
                  Class of {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="filter-status">
              Placement Status
            </label>
            <select
              id="filter-status"
              className="field-select"
              value={filters.placementStatus ?? 'all'}
              onChange={(e) =>
                updateFilter('placementStatus', e.target.value as PlacementStatus | 'all')
              }
            >
              <option value="all">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Placed">Placed</option>
              <option value="Higher Studies">Higher Studies</option>
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="filter-shortlist">
              Shortlist Cohort
            </label>
            <select
              id="filter-shortlist"
              className="field-select"
              value={filters.shortlistId ?? 'all'}
              onChange={(e) => updateFilter('shortlistId', e.target.value)}
            >
              <option value="all">All Students</option>
              {(data?.shortlists ?? []).map((sl) => (
                <option key={sl.id} value={sl.id}>
                  {sl.name} ({sl.memberIds.length})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              aria-expanded={showAdvanced}
              aria-controls="advanced-thresholds"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced ? 'Hide Thresholds' : 'More Criteria'}
              {activeCriteriaCount > 0 ? ` (${activeCriteriaCount})` : ''}
            </button>
            {activeCriteriaCount > 0 && (
              <button type="button" className="btn" onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </div>

        {showAdvanced && (
          <div id="advanced-thresholds" className="filter-advanced-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="min-cgpa">
                Min CGPA (0 - 10)
              </label>
              <input
                id="min-cgpa"
                type="number"
                step="0.1"
                min="0"
                max="10"
                className="field-input"
                placeholder="e.g. 8.5"
                value={filters.minCgpa ?? ''}
                onChange={(e) =>
                  updateFilter('minCgpa', e.target.value ? Number(e.target.value) : undefined)
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-test">
                Min Test Avg (%)
              </label>
              <input
                id="min-test"
                type="number"
                min="0"
                max="100"
                className="field-input"
                placeholder="e.g. 80"
                value={filters.minTestAvg ?? ''}
                onChange={(e) =>
                  updateFilter('minTestAvg', e.target.value ? Number(e.target.value) : undefined)
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-lc">
                Min LeetCode Solved
              </label>
              <input
                id="min-lc"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g. 250"
                value={filters.minLeetcode ?? ''}
                onChange={(e) =>
                  updateFilter('minLeetcode', e.target.value ? Number(e.target.value) : undefined)
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-gh">
                Min GitHub Commits (90d)
              </label>
              <input
                id="min-gh"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g. 150"
                value={filters.minGithubCommits ?? ''}
                onChange={(e) =>
                  updateFilter(
                    'minGithubCommits',
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-cf">
                Min Codeforces Rating
              </label>
              <input
                id="min-cf"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g. 1400"
                value={filters.minCodeforces ?? ''}
                onChange={(e) =>
                  updateFilter(
                    'minCodeforces',
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-ec">
                Min Activity Points
              </label>
              <input
                id="min-ec"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g. 60"
                value={filters.minExtracurricular ?? ''}
                onChange={(e) =>
                  updateFilter(
                    'minExtracurricular',
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-ig">
                Min Instagram Followers
              </label>
              <input
                id="min-ig"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g. 5000"
                value={filters.minInstagramFollowers ?? ''}
                onChange={(e) =>
                  updateFilter(
                    'minInstagramFollowers',
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="min-social">
                Min Total Social Reach
              </label>
              <input
                id="min-social"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g. 10000"
                value={filters.minTotalSocial ?? ''}
                onChange={(e) =>
                  updateFilter(
                    'minTotalSocial',
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="filter-track">
                Track
              </label>
              <select
                id="filter-track"
                className="field-select"
                value={filters.track ?? 'all'}
                onChange={(e) => updateFilter('track', e.target.value)}
              >
                <option value="all">All Tracks</option>
                {(data?.tracks ?? []).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="filter-lang">
                GitHub Language
              </label>
              <select
                id="filter-lang"
                className="field-select"
                value={filters.language ?? 'all'}
                onChange={(e) => updateFilter('language', e.target.value)}
              >
                <option value="all">All Languages</option>
                {(data?.languages ?? []).map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="filter-source">
                Data Source
              </label>
              <select
                id="filter-source"
                className="field-select"
                value={filters.dataSource ?? 'all'}
                onChange={(e) =>
                  updateFilter('dataSource', e.target.value as 'all' | 'real' | 'sample')
                }
              >
                <option value="all">All Records</option>
                <option value="real">Imported &amp; Live Only</option>
                <option value="sample">Sample Dataset Only</option>
              </select>
            </div>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={Boolean(filters.zeroBacklogsOnly)}
                onChange={(e) => updateFilter('zeroBacklogsOnly', e.target.checked)}
              />
              <span>Zero backlogs only</span>
            </label>
          </div>
        )}
      </section>

      {shortlistFeedback && (
        <div className="alert-inline alert-success" role="status">
          {shortlistFeedback}
        </div>
      )}

      {/* Results Toolbar */}
      {data && (
        <div className="table-toolbar">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
            <span className="tabular" style={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Showing {data.students.length} of {data.totalCount} student
              {data.totalCount === 1 ? '' : 's'}
            </span>
            {data.shortlists.length > 0 && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <label className="student-meta" htmlFor="active-shortlist-target">
                  Pin to shortlist:
                </label>
                <select
                  id="active-shortlist-target"
                  className="field-select"
                  style={{ minHeight: '36px', width: 'auto', padding: '0.25rem 0.6rem', fontSize: '0.84rem' }}
                  value={targetShortlistId}
                  onChange={(e) => setTargetShortlistId(e.target.value)}
                >
                  {data.shortlists.map((sl) => (
                    <option key={sl.id} value={sl.id}>
                      {sl.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <label className="student-meta" htmlFor="sort-select">
              Sort by:
            </label>
            <select
              id="sort-select"
              className="field-select"
              style={{ minHeight: '36px', width: 'auto', padding: '0.25rem 0.6rem', fontSize: '0.84rem' }}
              value={filters.sortBy ?? 'composite'}
              onChange={(e) => updateFilter('sortBy', e.target.value as SortField)}
            >
              <option value="composite">Composite Score</option>
              <option value="growthDelta">Term Growth Delta</option>
              <option value="cgpa">CGPA</option>
              <option value="avgTestScore">Test Score Avg</option>
              <option value="leetcodeSolved">LeetCode Solved</option>
              <option value="githubCommits90d">GitHub Commits (90d)</option>
              <option value="codeforcesRating">Codeforces Rating</option>
              <option value="extracurricularPoints">Extracurricular Points</option>
              <option value="instagramFollowers">Instagram Followers</option>
              <option value="totalSocialFollowers">Total Social Reach</option>
            </select>
          </div>
        </div>
      )}

      {/* Loading / Error / Empty / Data Views (R-27) */}
      {loading && !data ? (
        <div className="state-panel" role="status" aria-live="polite">
          <p style={{ margin: 0, fontWeight: 600 }}>Loading leaderboard records...</p>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.88rem' }}>
            Computing institutional sub-indices and sorting student trajectories.
          </p>
        </div>
      ) : error ? (
        <div className="state-panel state-panel-error" role="alert">
          <p style={{ margin: 0, fontWeight: 600 }}>Unable to load the talent leaderboard</p>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>{error}</p>
          <button type="button" className="btn" onClick={() => void loadLeaderboard()}>
            Retry Request
          </button>
        </div>
      ) : data && data.students.length === 0 ? (
        <div className="state-panel">
          <p style={{ margin: 0, fontWeight: 600 }}>
            {data.totalCount === 0
              ? 'No students in this college roster yet'
              : 'No students match the active filter thresholds'}
          </p>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.9rem', maxWidth: '52ch' }}>
            {data.totalCount === 0
              ? 'Add a student manually, import a CSV roster, or restore the sample dataset to start evaluating growth.'
              : 'Lower one or more minimum score thresholds or clear active department, backlog, or social reach filters.'}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {data.totalCount > 0 ? (
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                Reset All Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setAddModalOpen(true)}
                >
                  Register Student
                </button>
                <Link to="/import" className="btn">
                  Import CSV
                </Link>
              </>
            )}
          </div>
        </div>
      ) : (
        data && (
          <>
            {/* Desktop Tabular Ledger */}
            <div className="table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>
                      <span className="sr-only">Compare</span>
                    </th>
                    <th>Rank</th>
                    <th>Student</th>
                    <th>
                      <button
                        type="button"
                        className={`sort-header-btn ${filters.sortBy === 'composite' ? 'active' : ''}`}
                        onClick={() => toggleSort('composite')}
                      >
                        Composite{renderSortIndicator('composite')}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`sort-header-btn ${filters.sortBy === 'growthDelta' ? 'active' : ''}`}
                        onClick={() => toggleSort('growthDelta')}
                      >
                        Growth Δ{renderSortIndicator('growthDelta')}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`sort-header-btn ${filters.sortBy === 'cgpa' ? 'active' : ''}`}
                        onClick={() => toggleSort('cgpa')}
                      >
                        Academics &amp; Tests{renderSortIndicator('cgpa')}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`sort-header-btn ${filters.sortBy === 'githubCommits90d' ? 'active' : ''}`}
                        onClick={() => toggleSort('githubCommits90d')}
                      >
                        Coding Platforms{renderSortIndicator('githubCommits90d')}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`sort-header-btn ${filters.sortBy === 'extracurricularPoints' ? 'active' : ''}`}
                        onClick={() => toggleSort('extracurricularPoints')}
                      >
                        Extracurricular{renderSortIndicator('extracurricularPoints')}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className={`sort-header-btn ${filters.sortBy === 'instagramFollowers' ? 'active' : ''}`}
                        onClick={() => toggleSort('instagramFollowers')}
                      >
                        Instagram &amp; Social{renderSortIndicator('instagramFollowers')}
                      </button>
                    </th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((stu) => {
                    const isPinned = targetShortlistId
                      ? stu.shortlistIds.includes(targetShortlistId)
                      : stu.shortlistIds.length > 0;
                    const isChecked = selectedIds.includes(stu.id);

                    return (
                      <tr key={stu.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${stu.fullName} for comparison`}
                            checked={isChecked}
                            onChange={() => toggleSelectCandidate(stu.id)}
                          />
                        </td>
                        <td className="tabular">
                          <span className={`rank-num ${stu.rank <= 3 ? 'rank-top' : ''}`}>
                            {String(stu.rank).padStart(2, '0')}
                          </span>
                        </td>
                        <td>
                          <div className="student-cell">
                            <span className="avatar-monogram" aria-hidden="true">
                              {getInitials(stu.fullName)}
                            </span>
                            <div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.4rem' }}>
                                <Link to={`/students/${stu.id}`} className="student-name-link">
                                  {stu.fullName}
                                </Link>
                                {stu.isSample && <span className="sample-tag">SAMPLE</span>}
                              </div>
                              <div className="student-meta">
                                <span className="mono">{stu.rollNumber}</span> | {stu.department} &apos;
                                {String(stu.batchYear).slice(-2)} | {stu.track}
                              </div>
                              <div style={{ marginTop: '0.25rem' }}>
                                <span className={`status-pill ${statusClass(stu.placementStatus)}`}>
                                  {stu.placementStatus}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="tabular">
                          <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                            {stu.scores.compositeScore.toFixed(1)}
                          </div>
                          <div className="score-bar-track" aria-hidden="true">
                            <div
                              className="score-bar-fill"
                              style={{ width: `${Math.min(100, stu.scores.compositeScore)}%` }}
                            />
                          </div>
                        </td>
                        <td className="tabular">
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
                          <div className="student-meta">vs prior term</div>
                        </td>
                        <td className="tabular">
                          <div>
                            <strong>{stu.cgpa.toFixed(2)}</strong> CGPA
                          </div>
                          <div className="student-meta">
                            Tests: {stu.avgTestScore.toFixed(1)}%
                            {stu.backlogs > 0 ? ` | ${stu.backlogs} backlog` : ''}
                          </div>
                        </td>
                        <td className="tabular">
                          <div>
                            GH {stu.githubCommits90d}c / {stu.githubStars}★ | LC {stu.leetcodeSolved}
                          </div>
                          <div className="student-meta">
                            {stu.codeforcesRating > 0 ? `CF ${stu.codeforcesRating} | ` : ''}
                            {stu.leetcodeHard} Hard LC
                          </div>
                          {stu.githubTopLanguages.length > 0 && (
                            <div className="lang-list">
                              {stu.githubTopLanguages.slice(0, 3).map((lang) => (
                                <span key={lang} className="lang-tag">
                                  {lang}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="tabular">
                          <div>
                            <strong>{stu.extracurricularPoints} pts</strong>
                          </div>
                          <div className="student-meta">
                            {stu.hackathonsCount} hackathons
                            {stu.publicationsCount > 0 ? `, ${stu.publicationsCount} papers` : ''}
                          </div>
                          {stu.clubRoles[0] && (
                            <div className="student-meta">{stu.clubRoles[0]}</div>
                          )}
                        </td>
                        <td className="tabular">
                          <div>
                            IG{' '}
                            <strong>{formatCompactNumber(stu.instagramFollowers)}</strong>
                          </div>
                          <div className="student-meta">
                            Total {formatCompactNumber(stu.totalSocialFollowers)} across socials
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                            <Link to={`/students/${stu.id}`} className="btn btn-compact">
                              Growth Profile
                            </Link>
                            <button
                              type="button"
                              className="btn btn-compact"
                              onClick={() => void handleToggleShortlist(stu.id, stu.fullName)}
                            >
                              {isPinned ? 'Shortlisted' : 'Shortlist'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Reflow Cards */}
            <div className="mobile-student-cards">
              {data.students.map((stu) => {
                const isPinned = targetShortlistId
                  ? stu.shortlistIds.includes(targetShortlistId)
                  : stu.shortlistIds.length > 0;
                const isChecked = selectedIds.includes(stu.id);

                return (
                  <article key={stu.id} className="mobile-student-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                      <div className="student-cell">
                        <span className="rank-num tabular">
                          #{String(stu.rank).padStart(2, '0')}
                        </span>
                        <span className="avatar-monogram" aria-hidden="true">
                          {getInitials(stu.fullName)}
                        </span>
                        <div>
                          <Link to={`/students/${stu.id}`} className="student-name-link">
                            {stu.fullName}
                          </Link>
                          <div className="student-meta">
                            <span className="mono">{stu.rollNumber}</span> | {stu.department} &apos;
                            {String(stu.batchYear).slice(-2)}
                          </div>
                        </div>
                      </div>
                      <div className="tabular" style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                          {stu.scores.compositeScore.toFixed(1)}
                        </div>
                        <div
                          className={
                            stu.growthDelta > 0
                              ? 'delta-up'
                              : stu.growthDelta < 0
                                ? 'delta-down'
                                : 'delta-flat'
                          }
                          style={{ fontSize: '0.8rem' }}
                        >
                          Δ {formatDelta(stu.growthDelta)}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <span className={`status-pill ${statusClass(stu.placementStatus)}`}>
                        {stu.placementStatus}
                      </span>
                      {stu.isSample && <span className="sample-tag">SAMPLE</span>}
                    </div>

                    <div className="mobile-metrics-grid tabular">
                      <div>
                        <div className="student-meta">Academics</div>
                        <div>
                          {stu.cgpa.toFixed(2)} CGPA | {stu.avgTestScore.toFixed(0)}% Tests
                        </div>
                      </div>
                      <div>
                        <div className="student-meta">Coding</div>
                        <div>
                          GH {stu.githubCommits90d}c | LC {stu.leetcodeSolved}
                        </div>
                      </div>
                      <div>
                        <div className="student-meta">Extracurricular</div>
                        <div>
                          {stu.extracurricularPoints} pts ({stu.hackathonsCount} hacks)
                        </div>
                      </div>
                      <div>
                        <div className="student-meta">Instagram &amp; Social</div>
                        <div>
                          IG {formatCompactNumber(stu.instagramFollowers)} (Total{' '}
                          {formatCompactNumber(stu.totalSocialFollowers)})
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                      <Link to={`/students/${stu.id}`} className="btn btn-primary btn-compact">
                        View Growth
                      </Link>
                      <button
                        type="button"
                        className="btn btn-compact"
                        onClick={() => void handleToggleShortlist(stu.id, stu.fullName)}
                      >
                        {isPinned ? 'Shortlisted' : 'Shortlist'}
                      </button>
                      <label className="checkbox-label" style={{ marginLeft: 'auto', minHeight: '36px' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectCandidate(stu.id)}
                        />
                        <span>Compare</span>
                      </label>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )
      )}

      {/* Floating Compare Selection Dock */}
      {selectedIds.length > 0 && (
        <div className="compare-dock" role="region" aria-label="Candidate Comparison Selection">
          <span className="tabular" style={{ fontWeight: 600 }}>
            {selectedIds.length} candidate{selectedIds.length === 1 ? '' : 's'} selected for
            comparison (max 4)
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-compact" onClick={() => setSelectedIds([])}>
              Clear
            </button>
            <Link
              to={`/compare?ids=${encodeURIComponent(selectedIds.join(','))}`}
              className="btn btn-primary btn-compact"
            >
              Compare Selected
            </Link>
          </div>
        </div>
      )}

      <AddStudentModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreated={() => {
          setAddModalOpen(false);
          void loadLeaderboard();
        }}
      />
    </div>
  );
}
