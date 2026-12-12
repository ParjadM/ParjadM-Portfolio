import React, { useEffect, useRef, useState } from 'react';
import { BatteryFull, Volume2, Wifi, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { OsBrand } from './OsBrand.jsx';
import { OsClock } from './OsClock.jsx';
import { OsAppIcon } from './OsAppIcon.jsx';
import { AssistantWidget } from './AssistantWidget.jsx';
import { OsDialog } from './OsDialog.jsx';
import { BackgroundBlobs } from '../ui/BackgroundBlobs.jsx';
import { readPreferenceStorage, writePreferenceStorage } from '../../utils/consentStorage.js';

const pinned = ['browser', 'filesystem', 'terminal', 'settings', 'appstore', 'assistant'];

function loadPositions() {
  try {
    const saved = JSON.parse(readPreferenceStorage('os_desktop_icons') || '[]');
    // The previous desktop wrote absolute positions even for untouched shortcuts.
    return saved.filter(({ id, x, y }) => pinned.includes(id) && Number.isFinite(x) && Number.isFinite(y)
      && !(x === 20 && y === 20 + pinned.indexOf(id) * 100));
  } catch {
    return [];
  }
}

function Status({ openApp, exit }) {
  const { t } = useTranslation();
  const [online, setOnline] = useState(navigator.onLine);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  return (
    <header className="os-status">
      <OsBrand />
      <button className="os-tray" onClick={() => setVisible(true)} aria-haspopup="dialog" aria-label={t('os.system')}>
        {online ? <Wifi /> : <WifiOff />}<Volume2 /><BatteryFull />
      </button>
      {visible && (
        <OsDialog className="os-menu os-system" title={t('os.system')} onClose={() => setVisible(false)}>
          <p>{online ? t('os.online') : t('os.offline')}</p>
          {['settings', 'taskmanager'].map(id => (
            <button key={id} onClick={() => { setVisible(false); openApp(id); }}>{t(`os.labels.${id}`)}</button>
          ))}
          <button onClick={exit}>{t('os.shutDown')}</button>
        </OsDialog>
      )}
    </header>
  );
}

export function OsHome({ apps, wide, covered, wallpaper, osTheme, openApp, voice, exit, menuItems }) {
  const [positions, setPositions] = useState(loadPositions);
  const drag = useRef(null);
  const [menu, setMenu] = useState(null);
  const { t } = useTranslation();

  const savePositions = next => {
    setPositions(next);
    writePreferenceStorage('os_desktop_icons', JSON.stringify(next));
  };

  const drop = event => {
    if (!drag.current) return;
    event.preventDefault();
    const { id, dx, dy } = drag.current;
    savePositions([...positions.filter(p => p.id !== id), { id, x: event.clientX - dx, y: event.clientY - dy }]);
    drag.current = null;
  };

  return (
    <div className="os-home" inert={covered ? '' : undefined}
      onDragOver={event => { if (drag.current) event.preventDefault(); }} onDrop={drop}
      onContextMenu={event => {
        if (event.target.closest('dialog')) return;
        event.preventDefault();
        setMenu({ left: event.clientX, top: event.clientY });
      }}>
      {wallpaper !== 'orbit' && (
        <div className="os-wallpaper">
          {wallpaper === 'blobs' ? <BackgroundBlobs theme={osTheme} darkMode /> :
            wallpaper !== 'solid' && <img key={wallpaper} src={wallpaper} alt="" referrerPolicy="no-referrer"
              onError={event => { event.currentTarget.hidden = true; }} />}
        </div>
      )}
      <Status openApp={openApp} exit={exit} />
      <OsClock />
      <div className="os-pins">
        {pinned.map(id => {
          const app = apps.find(a => a.id === id);
          const position = wide && positions.find(p => p.id === id);
          return (
            <button key={id} className="os-shortcut" data-pin={id} onClick={() => openApp(id)}
              draggable={wide}
              onDragStart={event => {
                const rect = event.currentTarget.getBoundingClientRect();
                event.dataTransfer.setData('text/plain', app.label);
                drag.current = { id, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
              }}
              onDragEnd={() => { drag.current = null; }}
              style={position ? {
                position: 'fixed',
                left: `clamp(0px, ${position.x}px, 100vw - 112px)`,
                top: `clamp(64px, ${position.y}px, 100dvh - var(--dock-area) - var(--tile) - 26px)`,
              } : undefined}>
              <span className="os-tile"><OsAppIcon id={id} icon={app.icon} /></span>
              {app.label}
            </button>
          );
        })}
      </div>
      <div className="os-voice">
        <AssistantWidget voice={voice} onOpen={() => openApp('assistant')} />
      </div>
      {menu && (
        <OsDialog title={t('os.desktop')} className="os-menu os-context" onClose={() => setMenu(null)}
          style={{ '--menu-x': `${menu.left}px`, '--menu-y': `${menu.top}px` }}>
          {Object.entries({ ...menuItems, resetIcons: () => savePositions([]) }).map(([key, action]) => (
            <button key={key} onClick={() => { setMenu(null); action(); }}>{t(`os.${key}`)}</button>
          ))}
        </OsDialog>
      )}
    </div>
  );
}
