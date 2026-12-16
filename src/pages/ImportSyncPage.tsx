import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { LeaderboardResponse } from '@shared/types';
import { api } from '../api/client';

const EXAMPLE_CSV = [
  'rollNumber,fullName,email,department,batchYear,semester,track,placementStatus,cgpa,sgpaLatest,attendancePct,backlogs,avgTestScore,aptitudeScore,coreCsScore,githubUsername,githubRepos,githubCommits90d,githubStars,githubTopLanguages,leetcodeUsername,leetcodeSolved,leetcodeHard,leetcodeContestRating,codeforcesHandle,codeforcesRating,extracurricularPoints,hackathonsCount,publicationsCount,clubRoles,instagramHandle,instagramFollowers,linkedinFollowers,xFollowers,youtubeSubscribers',
  'CS24B091,Aditi Sharma,aditi.sharma@campus.edu,CSE,2027,5,Full Stack,Available,9.18,9.32,94,0,89.5,90,91,octocat,18,145,64,TypeScript;Python,aditisharma,312,44,1720,aditi_cf,1460,72,3,1,Coding Club Coordinator,aditi.builds,4200,2600,1150,0',
].join('\n');

export function ImportSyncPage() {
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    kind: 'success' | 'error';
    text: string;
    errors?: string[];
  } | null>(null);

  const [roster, setRoster] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [datasetBusy, setDatasetBusy] = useState(false);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getLeaderboard({ sortBy: 'composite', sortDir: 'desc' });
      setRoster(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load student roster.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setImportResult(null);
  };

  const handleImportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) {
      setImportResult({ kind: 'error', text: 'Paste CSV rows or select a .csv file first.' });
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const res = await api.importCsv(csvText);
      setImportResult({
        kind: 'success',
        text: `Imported ${res.createdCount} new student(s) and updated ${res.updatedCount} existing record(s).`,
        errors: res.errors,
      });
      await loadRoster();
    } catch (err) {
      setImportResult({
        kind: 'error',
        text: err instanceof Error ? err.message : 'CSV import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleSyncStudent = async (id: string, name: string) => {
    setSyncingId(id);
    setSyncMessage(null);
    try {
      const res = await api.syncStudent(id);
      const summary =
        res.outcomes.length > 0
          ? res.outcomes.map((o) => `${o.platform}: ${o.message}`).join(' | ')
          : 'No coding handles configured on this profile.';
      setSyncMessage(`${name}: ${summary}`);
      await loadRoster();
    } catch (err) {
      setSyncMessage(`${name}: ${err instanceof Error ? err.message : 'Sync failed.'}`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleClearSample = async () => {
    setDatasetBusy(true);
    try {
      await api.clearSampleData();
      await loadRoster();
    } finally {
      setDatasetBusy(false);
    }
  };

  const handleRestoreSample = async () => {
    setDatasetBusy(true);
    try {
      await api.restoreSampleData();
      await loadRoster();
    } finally {
      setDatasetBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Import Roster &amp; Live Platform Sync</h1>
          <p className="page-subtitle">
            Upload institutional academic/social CSV records and synchronize live public GitHub,
            LeetCode, and Codeforces metrics.
          </p>
        </div>
        <a href="/api/import/template.csv" className="btn">
          Download CSV Template
        </a>
      </div>

      <div className="domain-grid">
        {/* CSV Importer */}
        <section className="surface" aria-label="CSV Bulk Import">
          <h2 className="section-heading">Bulk CSV Student Import</h2>
          <p className="student-meta" style={{ margin: '0 0 1rem' }}>
            Matches existing students by roll number or creates new records. Includes CGPA, test
            averages, coding handles, extracurricular points, and Instagram/social follower counts.
          </p>

          {importResult && (
            <div
              className={`alert-inline ${importResult.kind === 'success' ? 'alert-success' : 'alert-error'}`}
              role="status"
            >
              <div>{importResult.text}</div>
              {importResult.errors && importResult.errors.length > 0 && (
                <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
                  {importResult.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form onSubmit={handleImportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="csv-file-input">
                Choose CSV File
              </label>
              <input
                id="csv-file-input"
                type="file"
                accept=".csv,text/csv"
                className="field-input"
                style={{ paddingTop: '0.55rem' }}
                onChange={(e) => void handleFileUpload(e)}
              />
            </div>

            <div className="field-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="field-label" htmlFor="csv-textarea">
                  CSV Payload
                </label>
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => {
                    setCsvText(EXAMPLE_CSV);
                    setImportResult(null);
                  }}
                >
                  Load Example Row
                </button>
              </div>
              <textarea
                id="csv-textarea"
                className="field-textarea"
                placeholder="rollNumber,fullName,email,department,batchYear,..."
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary" disabled={importing}>
                {importing ? 'Importing...' : 'Import CSV Roster'}
              </button>
              {csvText && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setCsvText('');
                    setImportResult(null);
                  }}
                >
                  Clear Text
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Dataset Status & Platform Sync */}
        <section className="surface" aria-label="Dataset and Sync Controls">
          <h2 className="section-heading">Dataset Management &amp; Live Sync</h2>

          {roster && (
            <div className="recessed tabular" style={{ margin: '0.75rem 0 1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
              <div>
                <div className="student-meta">Stored Profiles</div>
                <strong>
                  {roster.realCount} imported/live | {roster.sampleCount} labeled sample
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {roster.sampleCount > 0 ? (
                  <button
                    type="button"
                    className="btn btn-compact"
                    disabled={datasetBusy}
                    onClick={() => void handleClearSample()}
                  >
                    Clear Sample Dataset
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-compact"
                    disabled={datasetBusy}
                    onClick={() => void handleRestoreSample()}
                  >
                    Restore Sample Dataset
                  </button>
                )}
              </div>
            </div>
          )}

          {syncMessage && (
            <div className="alert-inline alert-success" role="status">
              {syncMessage}
            </div>
          )}

          {loading && !roster ? (
            <p className="student-meta" role="status">
              Loading student roster...
            </p>
          ) : loadError ? (
            <div className="state-panel state-panel-error" role="alert">
              <p style={{ margin: 0, fontWeight: 600 }}>Unable to load student roster</p>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>{loadError}</p>
              <button type="button" className="btn btn-compact" onClick={() => void loadRoster()}>
                Retry
              </button>
            </div>
          ) : roster && roster.students.length === 0 ? (
            <p className="student-meta">
              No student profiles in the database yet. Import a CSV or load the sample dataset.
            </p>
          ) : (
            roster && (
              <div style={{ maxHeight: '360px', overflowY: 'auto', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-sm)' }}>
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Handles</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.students.map((stu) => (
                      <tr key={stu.id}>
                        <td>
                          <Link to={`/students/${stu.id}`} className="student-name-link">
                            {stu.fullName}
                          </Link>
                          <div className="student-meta mono">{stu.rollNumber}</div>
                        </td>
                        <td className="student-meta mono">
                          {stu.githubUsername ? `GH:${stu.githubUsername}` : ''}{' '}
                          {stu.leetcodeUsername ? `LC:${stu.leetcodeUsername}` : ''}{' '}
                          {stu.codeforcesHandle ? `CF:${stu.codeforcesHandle}` : ''}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-compact"
                            disabled={syncingId === stu.id}
                            onClick={() => void handleSyncStudent(stu.id, stu.fullName)}
                          >
                            {syncingId === stu.id ? 'Syncing...' : 'Sync Now'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>
      </div>
    </div>
  );
}
