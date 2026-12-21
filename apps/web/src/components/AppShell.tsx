import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { useI18n, type DictKey } from '../i18n';
import { BrandMark } from './BrandMark';
import { ConnectionBadge } from './ConnectionBadge';
import { Icon, type IconName } from './Icon';
import { ThemeLangControls } from './ThemeLangControls';

interface NavItem {
  to: string;
  labelKey: DictKey;
  icon: IconName;
  end?: boolean;
}

const MAIN_NAV: NavItem[] = [
  { to: '/app', labelKey: 'nav.chat', icon: 'chat', end: true },
  { to: '/app/tasks', labelKey: 'nav.tasks', icon: 'tasks' },
  { to: '/app/notes', labelKey: 'nav.notes', icon: 'notes' },
  { to: '/app/projects', labelKey: 'nav.projects', icon: 'projects' },
];

const SECONDARY_NAV: NavItem[] = [
  { to: '/app/usage', labelKey: 'nav.usage', icon: 'chart' },
  { to: '/app/settings', labelKey: 'nav.settings', icon: 'settings' },
];

const MOBILE_NAV: NavItem[] = [
  { to: '/app', labelKey: 'nav.chat', icon: 'chat', end: true },
  { to: '/app/tasks', labelKey: 'nav.tasks', icon: 'tasks' },
  { to: '/app/notes', labelKey: 'nav.notes', icon: 'notes' },
  { to: '/app/projects', labelKey: 'nav.projects', icon: 'projects' },
  { to: '/app/settings', labelKey: 'nav.settings', icon: 'settings' },
];

export function AppShell() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { meta } = useMeta();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const planName = user ? meta?.plans.find((plan) => plan.id === user.planId)?.name[locale] : null;
  const initial = user?.name?.trim().charAt(0) || '؟';

  const navLink = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
    >
      <Icon name={item.icon} size={19} />
      <span>{t(item.labelKey)}</span>
    </NavLink>
  );

  return (
    <div className="shell">
      <a className="skip-link" href="#app-main">
        {t('nav.openApp')}
      </a>

      <aside id="app-sidebar" className={`shell-sidebar ${drawerOpen ? 'is-open' : ''}`} aria-label={t('nav.openApp')}>
        <div className="sidebar-top">
          <Link to="/" className="brand">
            <BrandMark size={36} />
            <span className="brand-text">
              <strong>{t('app.name')}</strong>
              <small>{t('app.tagline')}</small>
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon sidebar-close"
            aria-label={t('common.close')}
            onClick={() => setDrawerOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label={t('nav.openApp')}>
          {MAIN_NAV.map(navLink)}
          <p className="nav-label">{t('common.account')}</p>
          {SECONDARY_NAV.map(navLink)}
          {user?.role === 'admin' ? (
            <NavLink to="/app/admin" className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}>
              <Icon name="shield" size={19} />
              <span>{t('nav.admin')}</span>
            </NavLink>
          ) : null}
        </nav>

        <div className="sidebar-footer">
          <ConnectionBadge />
          <ThemeLangControls />
          {user ? (
            <Link to="/app/settings" className="user-card">
              <span className="avatar" aria-hidden="true">
                {initial}
              </span>
              <span className="user-meta">
                <strong>{user.name}</strong>
                <small>{planName ?? t('common.account')}</small>
              </span>
              <Icon name="settings" size={16} />
            </Link>
          ) : (
            <Link to="/login" className="user-card">
              <span className="avatar avatar-guest" aria-hidden="true">
                <Icon name="user" size={18} />
              </span>
              <span className="user-meta">
                <strong>{t('settings.guestTitle')}</strong>
                <small>{t('common.signIn')}</small>
              </span>
            </Link>
          )}
        </div>
      </aside>

      {drawerOpen ? <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" /> : null}

      <div className="shell-main">
        <header className="shell-topbar">
          <button
            type="button"
            className="btn btn-ghost btn-icon mobile-menu"
            aria-label={t('nav.openApp')}
            aria-expanded={drawerOpen}
            aria-controls="app-sidebar"
            onClick={() => setDrawerOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <Link to="/" className="brand brand-compact">
            <BrandMark size={30} />
            <strong>{t('app.name')}</strong>
          </Link>
          <div className="topbar-spacer" />
          <ConnectionBadge />
          <ThemeLangControls compact />
          <Link to={user ? '/app/settings' : '/login'} className="avatar avatar-link" aria-label={t('common.account')}>
            {user ? initial : <Icon name="user" size={18} />}
          </Link>
        </header>

        <main id="app-main" className="shell-content">
          <Outlet />
        </main>

        <nav className="bottom-nav" aria-label={t('nav.openApp')}>
          {MOBILE_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `bottom-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon name={item.icon} size={20} />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
