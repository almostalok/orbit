import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { OrbitLogo } from './OrbitLogo';

const NAV_ITEMS = [
  { to: '/', label: 'Overview' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/compare', label: 'Compare' },
  { to: '/import', label: 'Import & Sync' },
  { to: '/scoring', label: 'Weights & Shortlists' },
];

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = window.localStorage.getItem('orbit-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('orbit-theme', theme);
  }, [theme]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const isLanding = location.pathname === '/';

  const isNavActive = (to: string): boolean => {
    if (to === '/') {
      return location.pathname === '/';
    }
    if (to === '/leaderboard') {
      return (
        location.pathname.startsWith('/leaderboard') ||
        location.pathname.startsWith('/students/')
      );
    }
    return location.pathname.startsWith(to);
  };

  return (
    <div className={`app-shell ${isLanding ? 'app-shell-landing' : ''}`}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className={`app-header ${isLanding ? 'app-header-landing' : ''}`}>
        <div className="header-inner">
          <Link to="/" className="brand-link">
            <OrbitLogo size={34} />
            <span className="brand-wordmark">
              <span className="brand-title">Orbit</span>
              <span className="brand-sub">College Talent &amp; Growth Ledger</span>
            </span>
          </Link>

          <nav className="primary-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="nav-link"
                aria-current={isNavActive(item.to) ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            </button>

            <button
              ref={menuBtnRef}
              type="button"
              className="mobile-menu-btn"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? 'Close' : 'Menu'}
            </button>
          </div>
        </div>

        <nav
          id="mobile-nav-drawer"
          className={`mobile-nav-drawer${mobileMenuOpen ? ' open' : ''}`}
          aria-label="Mobile Navigation"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="nav-link"
              aria-current={isNavActive(item.to) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <main
        id="main-content"
        className={isLanding ? 'main-content-landing' : 'main-content'}
      >
        <div key={location.pathname} className="page-transition">
          {children}
        </div>
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <span>Orbit Institutional Ledger: Coding, Academics, Extracurriculars &amp; Social Reach</span>
          <div className="footer-links">
            <Link to="/">Overview</Link>
            <Link to="/leaderboard">Leaderboard</Link>
            <Link to="/compare">Compare Candidates</Link>
            <Link to="/import">Import &amp; Live Sync</Link>
            <Link to="/scoring">Weights &amp; Shortlists</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
