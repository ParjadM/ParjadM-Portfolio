import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Native dialogs handle focus trapping, Escape and restoring focus to the trigger.
export function OsDialog({ title, className = '', onClose, children, style, focusSearch }) {
  const ref = useRef(null);
  const { t } = useTranslation();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    if (focusSearch) dialog.querySelector('input')?.focus();
    return () => dialog.close();
  }, [focusSearch]);

  return (
    <dialog ref={ref} className={`os-dialog os-glass ${className}`} aria-label={title} style={style}
      onCancel={onClose} onClick={event => {
        if (event.target !== ref.current) return;
        const { left, right, top, bottom } = ref.current.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
      }}>
      <div className="os-dialog-title">
        <h2>{title}</h2>
        <button onClick={onClose} aria-label={t('os.close')}><X size={19} /></button>
      </div>
      {children}
    </dialog>
  );
}
