import React, { useEffect, useState } from 'react';
import { LayoutGrid, Power, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { OsAppIcon } from './OsAppIcon.jsx';
import { OsDialog } from './OsDialog.jsx';
import { APP_META } from '../../os/apps.js';
import { getRecentApps } from '../../os/session.js';

const matches = (app, query) => {
  const aliases = APP_META.find(entry => entry.id === app.id)?.aliases ?? [];
  return [app.label, app.title, app.id, ...aliases].some(value => value.toLowerCase().includes(query));
};

function Launcher({ apps, onLaunch, onExit, onClose, focusSearch }) {
  const [search, setSearch] = useState('');
  const { t } = useTranslation();
  const query = search.trim().toLowerCase();
  const results = query ? apps.filter(app => matches(app, query)) : apps;
  const [recent] = useState(() => getRecentApps().map(id => apps.find(app => app.id === id)).filter(Boolean));
  return (
    <OsDialog className="os-launcher" title={t('os.apps')} onClose={onClose} focusSearch={focusSearch}>
      <form className="os-search" role="search" onSubmit={event => {
        event.preventDefault();
        if (query && results.length) onLaunch(results[0].id);
      }}>
        <Search size={20} aria-hidden="true" />
        <input type="search" aria-label={t('os.search')} placeholder={t('os.search')} autoComplete="off"
          value={search} onChange={event => setSearch(event.target.value)} />
      </form>
      <div className="os-app-list">
        {!query && recent.length > 0 && (
          <div className="os-recent">
            <h3>{t('os.recent')}</h3>
            {recent.map(app => (
              <button key={app.id} onClick={() => onLaunch(app.id)}>{app.label}</button>
            ))}
          </div>
        )}
        {results.length === 0 && <p role="status" className="py-6 text-center">{t('os.noResults')}</p>}
        <div className="os-app-grid">
          {results.map(app => (
            <button key={app.id} className="os-shortcut" onClick={() => onLaunch(app.id)}>
              <span className="os-tile"><OsAppIcon id={app.id} icon={app.icon} /></span>
              {app.label}
            </button>
          ))}
        </div>
      </div>
      <button className="os-power" onClick={onExit}><Power size={17} />{t('os.shutDown')}</button>
    </OsDialog>
  );
}

export function OsDock({ apps, windows, activeId, toggle, openApp, exit }) {
  const [launcher, setLauncher] = useState(null);
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = event => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      if (document.querySelector('dialog[open]:not(.os-launcher)')) return;
      event.preventDefault();
      if (!event.repeat) setLauncher(current => current === 'search' ? null : 'search');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <nav className="os-dock os-glass" data-running={windows.length > 0} aria-label={t('os.dock')}>
        <button className="os-apps-button" onClick={() => setLauncher('apps')} aria-haspopup="dialog">
          <LayoutGrid size={23} /> {t('os.apps')}
        </button>
        <button className="os-search-button" onClick={() => setLauncher('search')} aria-label={t('os.search')}
          aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">
          <Search size={20} /><span>{t('os.search')}</span><kbd>Ctrl K</kbd>
        </button>
        {windows.length > 0 && (
          <div className="os-running">
            {windows.map(({ id }) => {
              const app = apps.find(a => a.id === id);
              return (
                <button key={id} onClick={() => toggle(id)} aria-pressed={activeId === id}
                  title={app.label} aria-label={app.label}>
                  <span className="os-tile"><OsAppIcon id={id} icon={app.icon} /></span>
                </button>
              );
            })}
          </div>
        )}
      </nav>
      {launcher && <Launcher apps={apps} focusSearch={launcher === 'search'}
        onLaunch={id => { setLauncher(null); openApp(id); }}
        onExit={() => { setLauncher(null); exit(); }} onClose={() => setLauncher(null)} />}
    </>
  );
}
