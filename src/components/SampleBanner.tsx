import { Link } from 'react-router-dom';

interface SampleBannerProps {
  sampleCount: number;
  realCount: number;
  busy: boolean;
  onClearSample: () => void;
  onRestoreSample: () => void;
}

export function SampleBanner({
  sampleCount,
  realCount,
  busy,
  onClearSample,
  onRestoreSample,
}: SampleBannerProps) {
  if (sampleCount === 0 && realCount > 0) {
    return null;
  }

  if (sampleCount === 0 && realCount === 0) {
    return (
      <div className="sample-banner" role="region" aria-label="Dataset Status">
        <div className="sample-banner-text">
          <span className="sample-tag">EMPTY ROSTER</span>
          <span>
            No student profiles are stored yet. Import a college CSV, register a student, or load
            the sample dataset to test filters.
          </span>
        </div>
        <div className="sample-banner-actions">
          <button
            type="button"
            className="btn btn-compact"
            disabled={busy}
            onClick={onRestoreSample}
          >
            Load Sample Dataset
          </button>
          <Link to="/import" className="btn btn-primary btn-compact">
            Import CSV
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sample-banner" role="region" aria-label="Sample Dataset Notice">
      <div className="sample-banner-text">
        <span className="sample-tag">[SAMPLE DATASET]</span>
        <span>
          Showing {sampleCount} labeled sample profile{sampleCount === 1 ? '' : 's'}
          {realCount > 0 ? ` alongside ${realCount} imported/live record${realCount === 1 ? '' : 's'}` : ''}.
          Sync real GitHub/LeetCode handles or upload your institution CSV anytime.
        </span>
      </div>
      <div className="sample-banner-actions">
        <Link to="/import" className="btn btn-compact">
          Import Real CSV
        </Link>
        <button
          type="button"
          className="btn btn-compact"
          disabled={busy}
          onClick={onClearSample}
        >
          {busy ? 'Clearing...' : 'Clear Sample Data'}
        </button>
      </div>
    </div>
  );
}
