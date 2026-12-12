import React, { useEffect, useRef, useState } from 'react';
import { Minus, Square, X, Columns2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const Window = ({
    id, title, icon, screen, mobile, isMinimized, isFocused, zIndex, onClose, onMinimize, onFocus,
    children, widget, onExpand, defaultSize = { width: 600, height: 400 }, defaultPosition = { x: 50, y: 50 },
}) => {
    const [mode, setMode] = useState('floating');
    const [bounds, setBounds] = useState({ ...defaultPosition, ...defaultSize });
    const cleanup = useRef(() => {});
    const { t } = useTranslation();
    useEffect(() => () => cleanup.current(), []);
    useEffect(() => { if (isMinimized) cleanup.current(); }, [isMinimized]);
    const availableHeight = screen.height;
    const width = Math.min(bounds.width, screen.width);
    const height = Math.min(bounds.height, availableHeight);
    const rect = {
        width, height,
        x: Math.max(0, Math.min(bounds.x, screen.width - width)),
        y: Math.max(0, Math.min(bounds.y, availableHeight - height)),
    };
    const startGesture = (event, resize = false) => {
        if (widget || mobile || mode !== 'floating' || event.button !== 0) return;
        event.preventDefault();
        cleanup.current();
        const start = { x: event.clientX, y: event.clientY };
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        const move = (e) => {
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            setBounds(resize ? {
                ...rect,
                width: Math.min(screen.width - rect.x, Math.max(280, rect.width + dx)),
                height: Math.min(availableHeight - rect.y, Math.max(180, rect.height + dy)),
            } : { ...rect, x: Math.max(0, Math.min(screen.width - rect.width, rect.x + dx)), y: Math.max(0, Math.min(availableHeight - rect.height, rect.y + dy)) });
        };
        const stop = (e) => {
            cleanup.current();
            if (!resize && e.type === 'pointerup') {
                if (e.clientY < 12) setMode('maximized');
                else if (e.clientX < 16) setMode('left');
                else if (e.clientX > screen.width - 16) setMode('right');
            }
        };
        cleanup.current = () => {
            target.removeEventListener('pointermove', move);
            target.removeEventListener('pointerup', stop);
            target.removeEventListener('pointercancel', stop);
            if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
        };
        target.addEventListener('pointermove', move);
        target.addEventListener('pointerup', stop);
        target.addEventListener('pointercancel', stop);
    };
    const full = mobile || mode === 'maximized';
    const snapped = mode === 'left' || mode === 'right';
    const toggleMaximize = () => {
        if (widget) onExpand();
        else setMode(mode === 'floating' ? 'maximized' : 'floating');
    };
    const focus = () => { if (!widget && !isFocused) onFocus(id); };
    const position = widget ? {} : {
        left: full ? 0 : snapped ? (mode === 'right' ? '50%' : 0) : rect.x,
        top: full || snapped ? 0 : rect.y,
        width: full ? '100%' : snapped ? '50%' : rect.width,
        height: full || snapped ? '100%' : rect.height,
        borderRadius: full ? 0 : undefined,
    };
    return (
        <section aria-label={title} data-os-window={id} data-focused={isFocused}
            onPointerDown={focus} onFocusCapture={focus}
            className={`os-window os-glass${widget ? ' os-widget' : ''}`}
            style={{ ...position, display: isMinimized ? 'none' : undefined, zIndex }}>
            <div onPointerDown={startGesture} onDoubleClick={() => { if (!mobile) toggleMaximize(); }}
                className={`os-titlebar ${!widget && !mobile && mode === 'floating' ? 'cursor-grab' : ''}`}>
                <span className="os-tile">{icon}</span>
                <span className="truncate flex-1">{title}</span>
                <div className="flex shrink-0" onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
                    <button aria-label={t('os.minimizeWindow', { title })} onClick={() => onMinimize(id)}>
                        <Minus size={18} />
                    </button>
                    {!mobile && !widget && (
                        <button aria-label={t(mode === 'left' ? 'os.snapRight' : 'os.snapLeft', { title })}
                            onClick={() => setMode(mode === 'left' ? 'right' : 'left')}>
                            <Columns2 size={16} />
                        </button>
                    )}
                    {!mobile && (
                        <button aria-label={t(mode === 'floating' ? 'os.maximizeWindow' : 'os.restoreWindow', { title })}
                            onClick={toggleMaximize}><Square size={15} /></button>
                    )}
                    <button aria-label={t('os.closeWindow', { title })} onClick={() => onClose(id)}><X size={18} /></button>
                </div>
            </div>
            <div className="flex-1 min-h-0 overflow-auto overscroll-contain relative">{children}</div>
            {!widget && !mobile && mode === 'floating' && (
                <div onPointerDown={e => startGesture(e, true)} aria-hidden="true"
                    className="absolute bottom-0 right-0 w-7 h-7 cursor-se-resize touch-none text-slate-400 flex items-center justify-center">◢</div>
            )}
        </section>
    );
};
