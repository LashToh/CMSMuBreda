import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { HiMenuAlt3, HiX } from 'react-icons/hi';
import { useRegister } from '../../context/RegisterContext';
import { useTranslation } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import LanguageSwitcher from '../LanguageSwitcher';
import InfoMenu, { INFO_ITEMS, isInfoPath } from '../InfoMenu';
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
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  const handleNav = (href) => {
    setMenuOpen(false);
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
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
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
        >
          {menuOpen ? <HiX /> : <HiMenuAlt3 />}
        </button>
      </nav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="navbar__mobile"
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
          >
            <LanguageSwitcher className="navbar__mobile-lang" />
            <ul className="navbar__mobile-links">
              {CMS_LINKS.map((link, i) => (
                <motion.li
                  key={link.to}
                  initial={{ opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  {link.submenu ? (
                    <>
                      <span className={`navbar__mobile-group${isInfoPath(pathname) ? ' is-active' : ''}`}>
                        {t(`nav.${link.key}`)}
                      </span>
                      <ul className="navbar__mobile-sub">
                        {INFO_ITEMS.map((sub) => (
                          <li key={sub.to}>
                            <NavLink
                              to={sub.to}
                              end
                              className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                              onClick={closeMenu}
                            >
                              {t(`nav.${sub.key}`)}
                            </NavLink>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <NavLink
                      to={link.to}
                      end={link.end}
                      className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                      onClick={closeMenu}
                    >
                      {t(`nav.${link.key}`)}
                    </NavLink>
                  )}
                </motion.li>
              ))}
              {isAuthenticated && (
                <motion.li
                  initial={{ opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: CMS_LINKS.length * 0.06 }}
                >
                  <NavLink
                    to="/account"
                    className={({ isActive }) => (isActive ? 'is-active' : undefined)}
                    onClick={closeMenu}
                  >
                    {t('nav.account')}
                  </NavLink>
                </motion.li>
              )}
            </ul>
            {isAuthenticated ? (
              <>
                <Link to="/account" className="btn btn--secondary btn--large" onClick={closeMenu}>
                  {user?.username || t('nav.account')}
                </Link>
                <button
                  type="button"
                  className="btn btn--primary btn--large"
                  onClick={() => { closeMenu(); logout(); }}
                >
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn--secondary btn--large" onClick={closeMenu}>
                  {t('nav.login')}
                </Link>
                <button
                  type="button"
                  className="btn btn--primary btn--large"
                  onClick={() => { closeMenu(); openRegister(); }}
                >
                  {t('nav.register')}
                </button>
              </>
            )}
            <a href="#download" className="navbar__mobile-play" onClick={(e) => { e.preventDefault(); handleNav('#download'); }}>
              {t('nav.playNow')}
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
