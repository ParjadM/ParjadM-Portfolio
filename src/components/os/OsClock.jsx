import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ring from '../../assets/os/clock-ring.webp';
import { OsDialog } from './OsDialog.jsx';

function Calendar({ now, locale, onClose }) {
  const { t } = useTranslation();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  const sunday = first.getDate() - first.getDay();
  return (
    <OsDialog title={t('os.calendar')} onClose={onClose} className="os-calendar">
      <p className="text-lg">{now.toLocaleDateString(locale, { dateStyle: 'full' })}</p>
      <div className="grid grid-cols-7 gap-y-1 mt-4 text-sm">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="text-slate-400">{weekday.format(new Date(now.getFullYear(), now.getMonth(), sunday + i))}</span>
        ))}
        {Array.from({ length: days }, (_, i) => (
          <span key={i} style={i === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
            aria-current={now.getDate() === i + 1 ? 'date' : undefined}>{i + 1}</span>
        ))}
      </div>
    </OsDialog>
  );
}

export function OsClock() {
  const { t, i18n } = useTranslation();
  const [now, setNow] = useState(() => new Date());
  const [showCalendar, setShowCalendar] = useState(false);
  const locale = i18n.language.startsWith('fr') ? 'fr-CA' : 'en-CA';

  useEffect(() => {
    let timer;
    const sync = () => {
      clearTimeout(timer);
      const time = new Date();
      setNow(time);
      timer = setTimeout(sync, 60000 - time.getTime() % 60000);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const shortDate = (part) => now.toLocaleDateString(locale, { [part]: 'short' }).replace('.', '');
  return (
    <>
      <div className="os-orbit">
        <img src={ring} fetchPriority="high" alt="" draggable="false" width="1254" height="1254" />
        <button className="os-clock" onClick={() => setShowCalendar(true)}
          aria-haspopup="dialog" title={t('os.calendar')}>
          <time dateTime={now.toISOString()}>
            {String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}
          </time>
          <span>{shortDate('weekday')} {now.getDate()} {shortDate('month')}</span>
        </button>
      </div>
      {showCalendar && <Calendar now={now} locale={locale} onClose={() => setShowCalendar(false)} />}
    </>
  );
}
