import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../context/LanguageContext';
import LanguageSwitcher from '../LanguageSwitcher';
import { INFO_ITEMS, isInfoPath } from '../InfoMenu';
import './MobileMenu.scss';

const activeClass = ({ isActive }) => (isActive ? 'is-active' : undefined);

/**
 * The menu of the phone and tablet sizes, shared by the home page navbar and the inner pages (CmsShell).
 * It is rendered into document.body: a header with backdrop-filter is the containing block of its fixed
 * children, so inside the header a "fixed" panel was only as tall as the bar and the links spilled over the
 * page without a background. The panel sits under the bar (top), is opaque and locks the page scroll; the
 * bar's toggle (an X while it is open), a link, Escape or a change of page close it.
 */
export default function MobileMenu({ open, onClose, links, top = '4rem', onRegister, showAdmin = false, extra = null }) {
  const { isAuthenticated, user, logout } = useAuth();
  const { t } = useTranslation();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => { onClose(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="mobile-menu"
          style={{ '--mobile-menu-top': top }}
          initial={{ opacity: 0, x: '100%' }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: '100%' }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        >
          <LanguageSwitcher className="mobile-menu__lang" />
          <ul className="mobile-menu__links">
            {links.map((link) => (
              <li key={link.to}>
                {link.submenu ? (
                  <>
                    <span className={`mobile-menu__group${isInfoPath(pathname) ? ' is-active' : ''}`}>
                      {t(`nav.${link.key}`)}
                    </span>
                    <ul className="mobile-menu__sub">
                      {INFO_ITEMS.map((sub) => (
                        <li key={sub.to}>
                          <NavLink to={sub.to} end className={activeClass} onClick={onClose}>
                            {t(`nav.${sub.key}`)}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <NavLink to={link.to} end={link.end} className={activeClass} onClick={onClose}>
                    {t(`nav.${link.key}`)}
                  </NavLink>
                )}
              </li>
            ))}
            {isAuthenticated && (
              <li>
                <NavLink to="/account" className={activeClass} onClick={onClose}>
                  {t('nav.account')}
                </NavLink>
              </li>
            )}
            {isAuthenticated && showAdmin && (
              <li>
                <NavLink to="/admin" className={activeClass} onClick={onClose}>
                  Admin
                </NavLink>
              </li>
            )}
          </ul>
          <div className="mobile-menu__actions">
            {isAuthenticated ? (
              <>
                <Link to="/account" className="btn btn--secondary btn--large" onClick={onClose}>
                  {user?.username || t('nav.account')}
                </Link>
                <button type="button" className="btn btn--primary btn--large" onClick={() => { onClose(); logout(); }}>
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn--secondary btn--large" onClick={onClose}>
                  {t('nav.login')}
                </Link>
                {onRegister ? (
                  <button type="button" className="btn btn--primary btn--large" onClick={() => { onClose(); onRegister(); }}>
                    {t('nav.register')}
                  </button>
                ) : (
                  <Link to="/register" className="btn btn--primary btn--large" onClick={onClose}>
                    {t('nav.register')}
                  </Link>
                )}
              </>
            )}
          </div>
          {extra}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
