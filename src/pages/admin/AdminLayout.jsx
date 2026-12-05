import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAdmin } from './AdminContext.jsx';
import { getAdminLoginPath } from '../../utils/i18nRouting.js';
import { SITE_NAME } from '../../config/site.js';
import {
  LayoutDashboard, FileText, FolderKanban, BarChart3, Bot, DollarSign,
  MessageSquare, Store, Mail, Image, ScrollText, LogOut, ExternalLink, Code2, Menu, X,
} from 'lucide-react';
import './AdminLayout.css';

const NAVIGATION_GROUPS = [
  {
    label: '',
    tabs: [{ id: 'home', label: 'Overview', icon: LayoutDashboard, wide: true }],
  },
  {
    label: 'Content',
    tabs: [
      { id: 'blog', label: 'Blog', icon: FileText },
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'algorithms', label: 'Algorithms', icon: Code2 },
      { id: 'media', label: 'Media', icon: Image },
    ],
  },
  {
    label: 'Operations',
    tabs: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3, wide: true },
      { id: 'contact', label: 'Contact', icon: Mail, badgeKey: 'unreadContacts', badgeLabel: 'unread' },
      { id: 'app_store', label: 'App Store', icon: Store, badgeKey: 'pendingApps', badgeLabel: 'pending' },
      { id: 'audit', label: 'Audit log', icon: ScrollText },
    ],
  },
  {
    label: 'AI',
    tabs: [
      { id: 'ai', label: 'AI Context', icon: Bot },
      { id: 'ai_cost', label: 'AI Cost', icon: DollarSign },
      { id: 'interview_ai', label: 'Interview AI', icon: MessageSquare },
    ],
  },
];
const TABS = NAVIGATION_GROUPS.flatMap(({ tabs }) => tabs);

function AdminBrand({ compact = false }) {
  return (
    <div className="admin-brand">
      <span className="admin-brand-mark" aria-hidden="true">pm<span>.</span></span>
      <span className="admin-brand-label">
        <span className={compact ? 'sr-only' : undefined}>{SITE_NAME}</span>
        <span>Admin</span>
      </span>
    </div>
  );
}

function AdminNavigation({ activeTab, badges, onSelect }) {
  return (
    <nav className="admin-navigation" aria-label="Admin navigation">
      {NAVIGATION_GROUPS.map(({ label, tabs }) => (
        <div className="admin-navigation-group" key={label}>
          {label && <p className="admin-navigation-label">{label}</p>}
          <ul>
            {tabs.map(({ id, label: tabLabel, icon: Icon, badgeKey, badgeLabel }) => {
              const badge = badges[badgeKey] || 0;

              return (
                <li key={id}>
                  <button
                    type="button"
                    className="admin-navigation-link"
                    aria-current={activeTab === id ? 'page' : undefined}
                    onClick={() => onSelect(id)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{tabLabel}</span>
                    {badge > 0 && (
                      <span className="admin-navigation-badge">
                        {badge}<span className="sr-only"> {badgeLabel}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function AdminNavigationFooter({ showSiteLink, logoutError, onLogout }) {
  return (
    <div className="admin-navigation-footer">
      {showSiteLink && (
        <Link to="/" className="admin-navigation-link">
          <ExternalLink size={18} aria-hidden="true" /> Back to site
        </Link>
      )}
      <button type="button" onClick={onLogout} className="admin-navigation-link">
        <LogOut size={18} aria-hidden="true" /> Log out
      </button>
      {logoutError && <p role="alert" className="admin-logout-error">{logoutError}</p>}
    </div>
  );
}

export const AdminLayout = ({ children, activeTab = 'home', setTab }) => {
  const navigate = useNavigate();
  const { badges, refreshBadges } = useAdmin();
  const [logoutError, setLogoutError] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const drawerRef = useRef(null);
  const mainRef = useRef(null);
  const previousTab = useRef(null);
  const currentTab = TABS.find(({ id }) => id === activeTab) ?? TABS[0];

  useEffect(() => {
    const isFirstTab = previousTab.current === null;
    const enteredOverview = currentTab.id === 'home' && previousTab.current !== 'home';
    previousTab.current = currentTab.id;
    if (isFirstTab || enteredOverview) refreshBadges();
  }, [currentTab.id, refreshBadges]);

  useEffect(() => {
    const tablet = window.matchMedia?.('(min-width: 768px)');
    if (!tablet) return undefined;
    const closeOnResize = (event) => {
      if (event.matches && drawerRef.current?.open) drawerRef.current.close();
    };
    tablet.addEventListener('change', closeOnResize);
    return () => tablet.removeEventListener('change', closeOnResize);
  }, []);

  const openMenu = () => {
    drawerRef.current.showModal();
    setIsMenuOpen(true);
  };

  const selectTab = (id) => {
    if (drawerRef.current.open) {
      drawerRef.current.close();
      mainRef.current.focus({ preventScroll: true });
    }
    if (id === activeTab) return;
    setTab?.(id);
  };

  const handleLogout = async () => {
    setLogoutError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', cache: 'no-store' });
      if (response.ok || response.status === 401) {
        navigate(getAdminLoginPath(window.location.pathname), { replace: true });
        return;
      }
    } catch {
      // Keep the admin page available for retry if the server cannot revoke the session.
    }
    setLogoutError('Could not log out. Try again.');
  };

  const navigation = <AdminNavigation activeTab={currentTab.id} badges={badges} onSelect={selectTab} />;

  return (
    <div className="admin-shell">
      <a href="#admin-main" className="admin-skip-link">Skip to admin content</a>
      <header className="admin-mobile-header">
        <AdminBrand compact />
        <button
          type="button"
          className="admin-menu-button"
          aria-haspopup="dialog"
          aria-controls="admin-navigation-drawer"
          aria-expanded={isMenuOpen}
          onClick={openMenu}
        >
          <Menu size={20} aria-hidden="true" /> Menu
        </button>
      </header>

      <aside className="admin-sidebar">
        <AdminBrand />
        {navigation}
        <AdminNavigationFooter
          showSiteLink={currentTab.id !== 'home'}
          logoutError={logoutError}
          onLogout={handleLogout}
        />
      </aside>

      <dialog
        ref={drawerRef}
        id="admin-navigation-drawer"
        className="admin-drawer"
        aria-labelledby="admin-drawer-title"
        onClose={() => setIsMenuOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) drawerRef.current.close();
        }}
      >
        <div className="admin-drawer-inner">
          <header className="admin-drawer-header">
            <h2 id="admin-drawer-title">Admin menu</h2>
            <button
              type="button"
              className="admin-menu-button"
              aria-label="Close menu"
              onClick={() => drawerRef.current.close()}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          {navigation}
          <AdminNavigationFooter showSiteLink logoutError={logoutError} onLogout={handleLogout} />
        </div>
      </dialog>

      <div
        id="admin-main"
        className={`admin-main${currentTab.wide ? '' : ' admin-main--contained'}`}
        ref={mainRef}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
};

export { TABS };
