import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { BrandMark } from './BrandMark';
import { ThemeLangControls } from './ThemeLangControls';
import { Icon } from './Icon';

export function PublicLayout() {
  const { t } = useI18n();
  const { user } = useAuth();

  return (
    <div className="site">
      <a className="skip-link" href="#main">
        {t('common.open')} — {t('nav.home')}
      </a>
      <header className="site-header">
        <div className="container site-header-inner">
          <Link to="/" className="brand" aria-label={t('app.name')}>
            <BrandMark size={38} />
            <span className="brand-text">
              <strong>{t('app.name')}</strong>
              <small>Rifd</small>
            </span>
          </Link>
          <nav className="site-nav" aria-label={t('nav.home')}>
            <NavLink to="/" end>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/pricing">{t('nav.pricing')}</NavLink>
            <NavLink to="/privacy">{t('nav.privacy')}</NavLink>
            <NavLink to="/terms">{t('nav.terms')}</NavLink>
          </nav>
          <div className="site-actions">
            <ThemeLangControls compact />
            {user ? (
              <Link to="/app" className="btn btn-primary btn-sm">
                <Icon name="chat" size={16} />
                <span>{t('nav.openApp')}</span>
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm hide-sm">
                  {t('common.signIn')}
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  {t('common.getStarted')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="site-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <BrandMark size={30} />
            <div>
              <strong>{t('app.name')}</strong>
              <p>{t('app.tagline')}</p>
            </div>
          </div>
          <nav className="footer-links" aria-label={t('nav.home')}>
            <Link to="/pricing">{t('nav.pricing')}</Link>
            <Link to="/privacy">{t('nav.privacy')}</Link>
            <Link to="/terms">{t('nav.terms')}</Link>
            <Link to="/app">{t('nav.openApp')}</Link>
          </nav>
        </div>
        <div className="container footer-note">
          <p>{t('legal.draftBanner')}</p>
        </div>
      </footer>
    </div>
  );
}
