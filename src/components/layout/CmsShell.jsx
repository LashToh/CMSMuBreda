import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../context/LanguageContext';
import LanguageSwitcher from '../LanguageSwitcher';
import InfoMenu from '../InfoMenu';
import MarketNotifications from '../MarketNotifications';
import './CmsShell.scss';

const LINKS = [
  { to: '/', key: 'home', end: true },
  { to: '/news', key: 'news' },
  { to: '/about', key: 'about', submenu: true },
  { to: '/rankings', key: 'rankings' },
  { to: '/market', key: 'market', isNew: true },
  { to: '/donate', key: 'donate' },
  { to: '/downloads', key: 'downloads' },
];

export default function CmsShell() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { t } = useTranslation();

  return (
    <div className="cms-shell">
      <header className="cms-shell__header">
        <div className="cms-shell__inner">
          <Link to="/" className="cms-shell__brand" aria-label={t('nav.home')}>
            <img src="/assets/logo-b-blue.webp" alt={t('common.logoAlt')} width={48} height={48} />
            <span>MU Breda</span>
          </Link>

          <nav className="cms-shell__nav">
            {LINKS.map((link) =>
              link.submenu ? (
                <InfoMenu key={link.to} />
              ) : (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => [isActive ? 'is-active' : '', link.isNew ? 'cms-shell__nav-new' : ''].filter(Boolean).join(' ')}
                >
                  {link.isNew ? (
                    <>
                      <span className="cms-shell__nav-shimmer">{t(`nav.${link.key}`)}</span>
                    </>
                  ) : (
                    t(`nav.${link.key}`)
                  )}
                </NavLink>
              ),
            )}
          </nav>

          <div className="cms-shell__actions">
            <LanguageSwitcher />
            {isAuthenticated ? (
              <>
                <MarketNotifications key={user.username} />
                {isAdmin && (
                  <NavLink
                    to="/admin"
                    title="Admin"
                    aria-label="Admin"
                    className={({ isActive }) => `cms-shell__admin${isActive ? ' is-active' : ''}`}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
                      <path d="M9 12l2 2 4-4" />
                    </svg>
                  </NavLink>
                )}
                <NavLink
                  to="/account"
                  title={t('nav.account')}
                  aria-label={`${t('nav.account')}: ${user.username}`}
                  className={({ isActive }) => `cms-shell__user${isActive ? ' is-active' : ''}`}
                >
                  <svg className="cms-shell__user-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
                  </svg>
                  <span>{user.username}</span>
                </NavLink>
                <button type="button" className="btn btn--secondary" onClick={() => logout()}>
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn--secondary">
                  {t('nav.login')}
                </Link>
                <Link to="/register" className="btn btn--primary">
                  {t('nav.register')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="cms-shell__main">
        <Outlet />
      </main>
    </div>
  );
}
