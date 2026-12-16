import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ComparePage } from './pages/ComparePage';
import { ImportSyncPage } from './pages/ImportSyncPage';
import { LandingPage } from './pages/LandingPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ScoringPage } from './pages/ScoringPage';
import { StudentDetailPage } from './pages/StudentDetailPage';

function NotFoundPage() {
  return (
    <div className="state-panel">
      <h1 className="page-title" style={{ margin: 0 }}>
        Page not found
      </h1>
      <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
        The requested Orbit route does not exist.
      </p>
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <Link to="/leaderboard" className="btn btn-primary">
          Open Leaderboard
        </Link>
        <Link to="/" className="btn">
          Go to Overview
        </Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/students/:id" element={<StudentDetailPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/import" element={<ImportSyncPage />} />
          <Route path="/scoring" element={<ScoringPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
