import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { HiMenuAlt3, HiX } from 'react-icons/hi';
import { useRegister } from '../../context/RegisterContext';
import { useTranslation } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import LanguageSwitcher from '../LanguageSwitcher';
import InfoMenu from '../InfoMenu';
import MobileMenu from '../MobileMenu';
import './Navbar.scss';

const CMS_LINKS = [
  { key: 'home', to: '/', end: true },
  { key: 'news', to: '/news' },
  { key: 'about', to: '/about', submenu: true },
  { key: 'rankings', to: '/rankings' },
  { key: 'market', to: '/market' },
  { key: 'donate', to: '/donate' },
  { key: 'downloads', to: '/downloads' },
];

export default function Navbar() {
  const { openRegister } = useRegister();
  const { t } = useTranslation();
  const { isAuthenticated, user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTop, setMenuTop] = useState('4rem');
  const headerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNav = (href) => {
    setMenuOpen(false);
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
  };

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // The panel opens right under the bar, whatever its height is at this width.
  const toggleMenu = () => {
    const bottom = headerRef.current?.getBoundingClientRect().bottom;
    if (bottom) setMenuTop(`${Math.round(bottom)}px`);
    setMenuOpen((open) => !open);
  };

  return (
    <header ref={headerRef} className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
      <nav className="navbar__inner">
        <div className="navbar__brand">
          <Link
            to="/"
            className="navbar__logo"
            onClick={() => {
              setMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label={t('nav.home')}
          >
            <img
              src="/assets/logo-b-blue.webp"
              alt={t('common.logoAlt')}
              className="navbar__logo-img"
              width={40}
              height={40}
              decoding="async"
            />
            <span className="navbar__logo-text">
              <span>MU</span> BREDA
            </span>
          </Link>
        </div>

        <ul className="navbar__links">
          {CMS_LINKS.map((link) => (
            <li key={link.to}>
              {link.submenu ? (
                <InfoMenu />
              ) : (
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                >
                  {t(`nav.${link.key}`)}
                </NavLink>
              )}
            </li>
          ))}
          {isAuthenticated && (
            <li>
              <NavLink
                to="/account"
                className={({ isActive }) => (isActive ? 'is-active' : undefined)}
              >
                {t('nav.account')}
              </NavLink>
            </li>
          )}
        </ul>

        <div className="navbar__actions">
          <LanguageSwitcher />
          {isAuthenticated ? (
            <>
              <Link to="/account" className="btn btn--secondary navbar__register">
                {user?.username || t('nav.account')}
              </Link>
              <button type="button" className="btn btn--primary navbar__cta" onClick={() => logout()}>
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn--secondary navbar__register">
                {t('nav.login')}
              </Link>
              <button type="button" className="btn btn--primary navbar__cta" onClick={openRegister}>
                {t('nav.register')}
              </button>
            </>
          )}
        </div>

        <button
          className="navbar__toggle"
          onClick={toggleMenu}
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
        >
          {menuOpen ? <HiX /> : <HiMenuAlt3 />}
        </button>
      </nav>

      <MobileMenu
        open={menuOpen}
        onClose={closeMenu}
        links={CMS_LINKS}
        top={menuTop}
        onRegister={openRegister}
        extra={(
          <a href="#download" className="navbar__mobile-play" onClick={(e) => { e.preventDefault(); handleNav('#download'); }}>
            {t('nav.playNow')}
          </a>
        )}
      />
    </header>
  );
}
