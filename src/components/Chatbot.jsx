import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  PAGE_CONTEXT_EVENT,
  buildChatPayloadContext,
  getChatGreeting,
  getCurrentLocale,
} from '../utils/chatbotEvents.js';
import { useChatRequest } from '../utils/useChatRequest.js';
import { MAX_CHAT_CHARS } from '../utils/aiRequest.js';
import { useAssistantVoice } from './os/useAssistantVoice.js';
import { useTranslation } from 'react-i18next';
import { useSwipeDown } from '../utils/useSwipeDown.js';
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

const UserIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const MicIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" x2="12" y1="19" y2="22" />
  </svg>
);

const SpeakerIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

const SpeakerOffIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="23" y1="9" x2="17" y2="15" />
    <line x1="17" y1="9" x2="23" y2="15" />
  </svg>
);

const Chatbot = ({ theme = 'green', openRequest, onClose }) => {
  const { t, i18n } = useTranslation();
  const dialogRef = useRef(null);
  const isOpen = !!openRequest;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null);
  const { ask, loading, cancel } = useChatRequest();
  const tooLong = input.trim().length > MAX_CHAT_CHARS;
  const voice = useAssistantVoice(isOpen, { continuous: true });

  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [sessionPageContext, setSessionPageContext] = useState(null);
  const messagesContainerRef = useRef(null);
  const location = useLocation();
  const pendingSendRef = useRef(null);
  const handleSendRef = useRef(null);
  const handledRequest = useRef(null);
  const sessionPath = useRef(location.pathname);
  const voiceEnabledRef = useRef(false);

  useEffect(() => {
    if (sessionPath.current !== location.pathname) {
      sessionPath.current = location.pathname;
      setSessionPageContext(null);
    }
  }, [location.pathname]);

  useEffect(() => {
    const onPageContext = (event) => {
      setSessionPageContext(event.detail || null);
    };
    window.addEventListener(PAGE_CONTEXT_EVENT, onPageContext);
    return () => window.removeEventListener(PAGE_CONTEXT_EVENT, onPageContext);
  }, []);

  useEffect(() => {
    if (!openRequest || handledRequest.current === openRequest) return;
    handledRequest.current = openRequest;
    const { message, pageContext, autoSend } = openRequest;
    if (!dialogRef.current.open) dialogRef.current.showModal();
    // A follow-up after reopening the launcher still belongs to the selected card.
    if (pageContext) setSessionPageContext(pageContext);
    if (message) {
      if (autoSend) pendingSendRef.current = openRequest;
      else setInput(message);
    }
  }, [openRequest]);

  useEffect(() => {
    const pageContext = buildChatPayloadContext(location, sessionPageContext);
    setMessages((prev) => {
      if (prev.some(msg => msg.role === 'user')) return prev;
      return [{ role: 'model', text: getChatGreeting(location.pathname, pageContext) }];
    });
  }, [location.pathname, sessionPageContext, i18n.language]);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo?.({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'instant'
      });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, pending, isOpen]);

  useEffect(() => {
    if (!isOpen || window.matchMedia('(min-width: 640px)').matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [isOpen]);

  useEffect(() => {
    if (!voice.result) return;
    setInput(draft => draft ? `${draft} ${voice.result.text}` : voice.result.text);
  }, [voice.result]);

  useEffect(() => {
    // Don't dictate a spoken reply back into the next question.
    voiceEnabledRef.current = voiceEnabled && !voice.listening;
    if (voiceEnabled && voice.listening) window.speechSynthesis?.cancel();
  }, [voiceEnabled, voice.listening]);

  useEffect(() => {
    const stopPlayback = () => { if (voiceEnabledRef.current) window.speechSynthesis?.cancel(); };
    const onVisibilityChange = () => { if (document.hidden) stopPlayback(); };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stopPlayback();
    };
  }, []);

  const handleClose = () => {
    pendingSendRef.current = null;
    cancel();
    if (pending && !pending.autoSend) setInput(draft => draft || pending.question);
    setPending(null);
    if (voiceEnabledRef.current) window.speechSynthesis?.cancel();
    onClose();
  };

  const speakText = (text) => {
    if (!voiceEnabledRef.current || !dialogRef.current?.open || document.hidden || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const locale = getCurrentLocale();
      utterance.lang = locale === 'fr' ? 'fr-CA' : 'en-CA';
      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find(v => v.lang === utterance.lang) || voices.find(v => v.lang.startsWith(locale));
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Playback is optional. Keep the completed text reply available.
      voiceEnabledRef.current = false;
      setVoiceEnabled(false);
    }
  };

  const toggleVoice = () => {
    setVoiceEnabled(!voiceEnabled);
    if (voiceEnabled) window.speechSynthesis?.cancel();
  };

  const handleSend = async (e, prompt) => {
    e?.preventDefault();
    const text = (prompt?.message ?? input).trim();
    if (!text || loading || voice.listening || (!prompt && tooLong)) return;
    if (!prompt) setInput('');
    setPending({ question: text, answer: '', autoSend: !!prompt });

    const pageContext = buildChatPayloadContext(location, prompt?.pageContext || sessionPageContext);
    const result = await ask(text, pageContext, token => {
      setPending(prev => prev && { ...prev, answer: prev.answer + token });
    });

    if (!result) return;
    setPending(null);
    if (result.error && !prompt) setInput(draft => draft || text);
    const answer = result.reply || result.error;
    setMessages(prev => [...prev, { role: 'user', text }, { role: 'model', text: answer }]);
    speakText(answer);
  };

  handleSendRef.current = handleSend;
  useEffect(() => {
    const prompt = pendingSendRef.current;
    if (!isOpen || !prompt || loading || voice.listening) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || pendingSendRef.current !== prompt) return;
      pendingSendRef.current = null;
      handleSendRef.current(null, prompt);
    });
    return () => { cancelled = true; };
  }, [openRequest, isOpen, loading, voice.listening]);

  const close = () => dialogRef.current?.close();
  const chatSwipeHandlers = useSwipeDown(close);

  const gradientClass = getAccent(theme).gradientBtn;
  const transcript = pending ? [...messages, { role: 'user', text: pending.question }] : messages;
  if (pending?.answer) transcript.push({ role: 'model', text: pending.answer });

  return (
        <dialog
          ref={dialogRef}
          onClose={handleClose}
          aria-label={t('chatbot.title')}
          className="fixed inset-0 m-0 h-full w-full max-w-full max-h-full p-0 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-96 sm:h-[32rem] sm:max-h-[calc(100dvh-3rem)] bg-gray-900 text-white sm:border border-white/10 sm:rounded-2xl shadow-2xl open:flex flex-col overflow-hidden pointer-events-auto backdrop:bg-slate-950/40">
          {/* Header (swipe down to close on touch) */}
          <div className={`p-4 pt-safe-or-4 flex items-center justify-between ${gradientClass}`} {...chatSwipeHandlers}>
            <div className="flex items-center gap-2 text-white">
              <BotIcon className="w-5 h-5" />
              <span className="font-semibold">{t('chatbot.title')}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleVoice}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                disabled={!window.speechSynthesis || !window.SpeechSynthesisUtterance}
                aria-pressed={voiceEnabled}
                title={t('chatbot.readAloud')}
              >
                {voiceEnabled ? <SpeakerIcon className="w-4 h-4" /> : <SpeakerOffIcon className="w-4 h-4" />}
              </button>
              <button onClick={close} aria-label={t('chatbot.close')} className="p-2 text-white hover:text-white/80 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={messagesContainerRef} role="log" aria-label={t('chatbot.conversation')} aria-busy={loading} tabIndex={0} className="flex-1 overflow-y-auto p-4 space-y-4">
            {transcript.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} gap-2`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-white/10 text-white' : gradientClass + ' text-white'}`}>
                    {msg.role === 'user' ? <UserIcon className="w-4 h-4" /> : <BotIcon className="w-4 h-4" />}
                  </div>
                  <div className={`p-3 rounded-2xl ${msg.role === 'user' ? 'bg-white/10 text-white rounded-tr-sm' : 'bg-white/5 text-gray-200 border border-white/5 rounded-tl-sm'}`}>
                    <p className="text-sm whitespace-pre-wrap break-words leading-relaxed"><span className="sr-only">{msg.role === 'user' ? t('chatbot.you') : t('chatbot.title')}. </span>{msg.text}</p>
                  </div>
                </div>
              </div>
            ))}
            {loading && !pending?.answer && (
              <div className="flex justify-start">
                <div className="flex flex-row gap-2 max-w-[80%]">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${gradientClass} text-white`}>
                    <BotIcon className="w-4 h-4" />
                  </div>
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 rounded-tl-sm flex gap-1">
                    <span className="w-2 h-2 bg-white/40 rounded-full animate-pulse"></span>
                    <span className="w-2 h-2 bg-white/40 rounded-full animate-pulse delay-75"></span>
                    <span className="w-2 h-2 bg-white/40 rounded-full animate-pulse delay-150"></span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className="p-3 pb-safe-or-3 border-t border-white/10 bg-black/20">
            <p id="chat-privacy" className="text-xs text-gray-300 mb-2 px-1">{t('chatbot.privacyHint')}</p>
            {!voice.supported && (
              <p className="text-xs text-gray-400 mb-2 px-1">{t('chatbot.voiceUnavailable')}</p>
            )}
            {voice.listening && (
              <p role="status" className="text-xs text-gray-200 mb-2 px-1">{t('os.listening')}</p>
            )}
            {(tooLong || voice.error) && (
              <p role="alert" className="text-xs text-amber-300 mb-2 px-1">{tooLong ? t('chatbot.tooLong') : voice.error}</p>
            )}
            <form onSubmit={handleSend} className="flex items-center gap-2 mobile-input">
              {voice.supported && (
                <button
                  type="button"
                  onClick={voice.toggle}
                  className={`p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full transition-all ${voice.listening ? 'bg-red-500/30 text-red-300' : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'}`}
                  aria-pressed={voice.listening}
                  aria-label={voice.label}
                >
                  <MicIcon className="w-4 h-4" />
                </button>
              )}
              <input
                type="text"
                aria-label={t('chatbot.message')}
                aria-describedby="chat-privacy"
                aria-invalid={tooLong}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('chatbot.placeholder')}
                className="min-w-0 flex-1 bg-slate-800 border border-white/10 rounded-full px-4 py-2.5 text-base sm:text-sm text-white placeholder-gray-400 focus-visible:outline-white"
              />
              <button
                type="submit"
                aria-label={t('chatbot.send')}
                disabled={!input.trim() || loading || voice.listening || tooLong}
                className={`p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full ${gradientClass} text-white disabled:opacity-50 transition-all`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </form>
          </div>
        </dialog>
  );
};

export default Chatbot;
