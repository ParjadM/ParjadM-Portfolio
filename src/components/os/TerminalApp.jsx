import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useTerminalEngine } from '../../os/useTerminalEngine.js';
import { getAccent } from '../../utils/themeTokens.js';
import './TerminalApp.css';

const widgetHistory = [
    { type: 'system', text: '$ neofetch' },
    { type: 'version', text: 'ParjadOS 2.0' },
    { type: 'system', text: 'Web Edition' },
];

export const TerminalApp = ({ theme, osState, widget = false, isFocused = true }) => {
    const { fileSystem, setFileSystem, openApp } = osState || {};
    const inputRef = useRef(null);
    const scrollRef = useRef(null);
    const { t } = useTranslation();
    const {
        history, input, setInput, handleCommand, handleKeyDown, formatPrompt,
    } = useTerminalEngine({
        mode: 'os',
        fileSystem,
        setFileSystem,
        openApp,
        initialHistory: widget ? widgetHistory : undefined,
        promptHost: 'parjadm-os',
    });

    const prompt = formatPrompt();
    const accent = widget ? '' : getAccent(theme).text;
    useEffect(() => {
        if (!widget && isFocused) inputRef.current?.focus({ preventScroll: true });
    }, [widget, isFocused]);

    useEffect(() => {
        // Scroll just the terminal. An embedded widget must not move the desktop.
        const viewport = scrollRef.current;
        viewport.scrollTop = viewport.scrollHeight;
    }, [history, widget, isFocused]);

    return (
        <div
            className={`os-terminal font-mono ${widget ? 'os-terminal-widget' : ''}`}
            onClick={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus(); }}
        >
            <div className="os-terminal-scroll" ref={scrollRef}>
                <div role="log" aria-label={t('a11y.terminalOutput')}>
                    {history.map(({ text, type }, idx) => (
                        <div key={idx} className={type === 'user' ? accent : ''} data-entry={type}>
                            {widget && type === 'user' ? text.replace(/^guest@parjadm-os:.*?\$ /, '$ ') : text}
                        </div>
                    ))}
                </div>
                <form onSubmit={handleCommand}>
                    <span className={accent}>{widget && prompt.endsWith('$') ? '$' : prompt}</span>
                    <input
                        ref={inputRef}
                        aria-label={t('a11y.terminalCommand')}
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder=" "
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck="false"
                        autoComplete="off"
                    />
                </form>
            </div>
        </div>
    );
};
