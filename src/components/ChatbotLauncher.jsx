import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CHATBOT_OPEN_EVENT } from '../utils/chatbotEvents.js';
import { getAccent } from '../utils/themeTokens.js';

const BotIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M12 8V4H8" />
    <rect width="16" height="12" x="4" y="8" rx="2" />
    <path d="M2 14h2" />
    <path d="M20 14h2" />
    <path d="M15 13v2" />
    <path d="M9 13v2" />
  </svg>
);

export function ChatbotLauncher({ theme = 'green' }) {
  const [Chatbot, setChatbot] = useState(null);
  const { t } = useTranslation();
  const [openRequest, setOpenRequest] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const importRef = useRef(null);

  const gradientClass = getAccent(theme).gradientBtn;

  const loadChatbot = useCallback(async (detail) => {
    setOpenRequest(detail);
    setLoadFailed(false);
    if (Chatbot) return;
    try {
      importRef.current ??= import('./Chatbot.jsx');
      const mod = await importRef.current;
      setChatbot(() => mod.default);
    } catch {
      importRef.current = null;
      setLoadFailed(true);
    }
  }, [Chatbot]);

  useEffect(() => {
    const onOpen = (event) => loadChatbot(event.detail || {});
    window.addEventListener(CHATBOT_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(CHATBOT_OPEN_EVENT, onOpen);
  }, [loadChatbot]);

  return (
    <div className="site-chat-launcher fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-[9999] pointer-events-none">
      {loadFailed && <p role="alert" className="site-chat-error absolute bottom-24 right-4 w-64 rounded-lg bg-gray-900 p-3 text-white sm:bottom-16 sm:right-0">{t('chatbot.loadFailed')}</p>}
      <button
        type="button"
        onClick={() => loadChatbot({})}
        className={`site-chat-trigger absolute bottom-safe-fab right-4 sm:bottom-0 sm:right-0 p-4 min-w-[56px] min-h-[56px] flex items-center justify-center rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all duration-300 shadow-emerald-500/20 pointer-events-auto ${gradientClass}`}
        aria-label={t('chatbot.openLabel')}
        aria-haspopup="dialog"
      >
        <BotIcon className="w-6 h-6 text-white" />
      </button>
      {Chatbot && <Chatbot theme={theme} openRequest={openRequest} onClose={() => setOpenRequest(null)} />}
    </div>
  );
}
