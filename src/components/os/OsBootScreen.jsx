import React, { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { OsBrand } from './OsBrand.jsx';
import './OsBootScreen.css';

export const OsBootScreen = ({ onComplete, fastBoot = false }) => {
  const { t } = useTranslation();
  const duration = fastBoot ? 380 : 680;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const completed = useRef(false);

  const finish = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    onCompleteRef.current?.();
  }, []);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    const skip = (event) => {
      if (event.key === 'Escape') finish();
    };
    const timer = window.setTimeout(finish, duration);
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [duration, finish]);

  return (
    <div className="os-boot absolute inset-0 z-[100] grid place-items-center text-white motion-reduce:hidden">
      <div role="status">
        <span className="sr-only">{t('os.loading')} </span>
        <OsBrand />
        <div className="os-boot-line" style={{ animationDuration: `${duration}ms` }} />
      </div>
      <button
        type="button"
        onClick={finish}
        aria-keyshortcuts="Escape"
        className="absolute inset-0 w-full h-full flex justify-center items-end pb-[max(6vh,env(safe-area-inset-bottom))] text-sm text-slate-300 hover:text-white focus-visible:outline-cyan-300 focus-visible:-outline-offset-4"
      >
        {t('os.skipBoot')}
      </button>
    </div>
  );
};
