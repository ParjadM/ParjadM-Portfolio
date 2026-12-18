import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { SEO } from '../components/SEO.jsx';
import { getCurrentLocale } from '../utils/chatbotEvents.js';
import { getAccent } from '../utils/themeTokens.js';
import { interviewMessages, isTextList, MAX_CHAT_CHARS, postAiJson } from '../utils/aiRequest.js';

const debriefSections = [
  ['strengths', 'interview.strengths', 'text-emerald-300'],
  ['areasToImprove', 'interview.improve', 'text-amber-300'],
  ['standoutAnswers', 'interview.standoutAnswers', 'text-emerald-300'],
  ['weakAnswers', 'interview.weakAnswers', 'text-amber-300'],
  ['followUpQuestions', 'interview.followUps', 'text-white'],
];

function isDebrief(data) {
  return typeof data?.overallSummary === 'string' && data.overallSummary.trim()
    && debriefSections.every(([key]) => data[key] == null || isTextList(data[key]));
}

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

export const MockInterviewPage = ({ theme }) => {
  const { t } = useTranslation();
  const [isRecruiter, setIsRecruiter] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null);
  const [minTurns, setMinTurns] = useState(3);
  const [debrief, setDebrief] = useState(null);
  const [error, setError] = useState('');
  const requestRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const scrollInputIntoView = () => {
    requestAnimationFrame(() => {
      inputRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    });
  };

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => scrollInputIntoView();
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  const accent = getAccent(theme);
  const gradientClass = accent.gradientBtn;

  useEffect(() => {
    const log = messagesContainerRef.current;
    log?.scrollTo?.({ top: log.scrollHeight, behavior: 'smooth' });
  }, [messages, pending?.question]);

  // Only completed question/answer pairs belong in provider context or the debrief.
  const visibleMessages = [{ role: 'model', parts: [{ text: t('interview.greeting') }] }, ...messages];
  if (pending?.question) visibleMessages.push(pending.question);
  const userTurns = messages.filter((message) => message.role === 'user').length;
  const canDebrief = userTurns >= minTurns && !debrief;
  const tooLong = input.trim().length > MAX_CHAT_CHARS;
  const canAsk = !!input.trim() && !tooLong;

  const submit = async (isDebriefRequest) => {
    if (requestRef.current || !(isDebriefRequest ? canDebrief : canAsk)) return;
    const controller = new AbortController();
    requestRef.current = controller;
    const question = isDebriefRequest ? null : { role: 'user', parts: [{ text: input.trim() }] };
    const locale = getCurrentLocale();
    setPending({ question, isDebriefRequest });
    setError('');
    if (question) setInput('');
    try {
      const context = interviewMessages(messages, question);
      const { res, data } = isDebriefRequest
        ? await postAiJson('/api/ai/interview/debrief', { messages: context, locale }, controller.signal)
        : await postAiJson('/api/ai/interview', { messages: context, isRecruiter, locale }, controller.signal);
      if (controller.signal.aborted) return;
      if (Number.isInteger(data?.debriefMinTurns) && data.debriefMinTurns > 0) {
        setMinTurns(data.debriefMinTurns);
      }
      const valid = isDebriefRequest ? isDebrief(data) : typeof data?.reply === 'string' && data.reply.trim();
      if (!res.ok || !valid) {
        if (question) setInput(draft => draft || input);
        if (res.status === 400 && isDebriefRequest && Number.isInteger(data?.debriefMinTurns)) {
          setError(t('interview.debriefNeedMore', { count: data.debriefMinTurns }));
        } else if (res.status === 429) setError(t('chatbot.busy'));
        else if (res.status === 413) setError(t('chatbot.tooLong'));
        else setError(t(isDebriefRequest ? 'interview.debriefFailed' : 'chatbot.replyFailed'));
      } else if (isDebriefRequest) {
        setDebrief(data);
      } else {
        setDebrief(null);
        setMessages([...messages, question, { role: 'model', parts: [{ text: data.reply }] }]);
      }
    } catch {
      if (controller.signal.aborted) return;
      if (question) setInput(draft => draft || input);
      setError(t('interview.networkError'));
    } finally {
      requestRef.current = null;
      if (!controller.signal.aborted) setPending(null);
    }
  };

  if (isRecruiter === null) {
    return (
      <div className="min-h-screen flex items-center justify-center py-20 px-4">
        <SEO titleKey="seo.interviewTitle" descriptionKey="seo.interviewDesc" />
        <div className="bg-gray-900/80 backdrop-blur-xl border border-white/10 p-8 rounded-3xl max-w-lg w-full text-center shadow-2xl">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-white/10 flex items-center justify-center">
            <BotIcon className={`w-8 h-8 ${accent.text}`} />
          </div>
          <h1 className="text-3xl font-bold text-white mb-4">{t('interview.title')}</h1>
          <p className="text-gray-300 mb-8 leading-relaxed">
            {t('interview.rolePrompt')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => setIsRecruiter(true)}
              className={`px-6 py-3 rounded-xl font-semibold text-white shadow-lg transition-transform hover:scale-105 active:scale-95 ${gradientClass}`}
            >
              {t('interview.recruiter')}
            </button>
            <button
              onClick={() => setIsRecruiter(false)}
              className="px-6 py-3 rounded-xl font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/5 transition-transform hover:scale-105 active:scale-95"
            >
              {t('interview.candidate')}
            </button>
          </div>
          <p className="mt-6 text-sm text-gray-300">
            {t('interview.limits')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col pt-20 lg:pt-24 px-4 pb-4 md:px-8 max-w-5xl mx-auto w-full">
      <SEO titleKey="seo.interviewTitle" descriptionKey="seo.interviewDesc" />
      <div className="flex-1 bg-gray-900/60 backdrop-blur-md border border-white/10 rounded-3xl shadow-2xl flex flex-col min-h-0 overflow-hidden">
        {/* Header */}
        <div className={`p-5 flex items-center justify-between border-b border-white/10 bg-black/20`}>
          <div className="flex items-center gap-3 text-white">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${gradientClass}`}>
              <BotIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold tracking-wide">{t('interview.title')}</h1>
              <span className="text-xs text-emerald-400 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                {t('interview.active')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={!!pending || !canDebrief}
            className="text-xs font-semibold px-3 py-1.5 rounded-full border border-white/20 text-gray-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
            title={userTurns < minTurns ? t('interview.debriefNeedMore', { count: minTurns }) : t('interview.debrief')}
          >
            {t(pending?.isDebriefRequest ? 'interview.debriefLoading' : 'interview.debrief')}
          </button>
        </div>

        {/* Messages Container */}
        <div ref={messagesContainerRef} role="log" aria-label={t('interview.title')} aria-busy={!!pending?.question} tabIndex={0} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
          {visibleMessages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[85%] md:max-w-[75%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} gap-3`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg ${msg.role === 'user' ? 'bg-white/10 text-white' : gradientClass + ' text-white'}`}>
                  {msg.role === 'user' ? <UserIcon className="w-5 h-5" /> : <BotIcon className="w-5 h-5" />}
                </div>
                <div className={`min-w-0 p-4 rounded-2xl shadow-sm ${msg.role === 'user' ? 'bg-white/10 text-white rounded-tr-sm border border-white/5' : 'bg-black/40 text-gray-200 border border-white/10 rounded-tl-sm'}`}>
                  <p className="text-[15px] whitespace-pre-wrap break-words leading-relaxed">
                    <span className="sr-only">{msg.role === 'user' ? t('chatbot.you') : t('chatbot.title')}. </span>
                    {msg.parts[0].text}
                  </p>
                </div>
              </div>
            </div>
          ))}
          
          {pending?.question && (
            <div className="flex justify-start">
              <div className="flex flex-row gap-3 max-w-[80%]">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg ${gradientClass} text-white`}>
                  <BotIcon className="w-5 h-5" />
                </div>
                <div className="p-5 rounded-2xl bg-black/40 border border-white/10 rounded-tl-sm flex gap-2 items-center">
                  <span className="w-2 h-2 bg-white/40 rounded-full animate-pulse"></span>
                  <span className="w-2 h-2 bg-white/40 rounded-full animate-pulse delay-75"></span>
                  <span className="w-2 h-2 bg-white/40 rounded-full animate-pulse delay-150"></span>
                </div>
              </div>
            </div>
          )}
        </div>

        {(error || tooLong) && (
          <div role="alert" className="px-6 pb-2 text-red-300 text-sm">{tooLong ? t('chatbot.tooLong') : error}</div>
        )}

        {debrief && (
          <section tabIndex={0} aria-label={t('interview.debriefTitle')} className="mx-6 mb-4 p-4 rounded-2xl bg-black/40 border border-white/10 text-sm text-gray-300 space-y-3 max-h-48 overflow-y-auto break-words">
            <h2 className="text-white font-semibold">{t('interview.debriefTitle')}</h2>
            <p>{debrief.overallSummary}</p>
            {debriefSections.map(([key, label, color]) => debrief[key]?.length > 0 && (
              <div key={key}>
                <h3 className={`font-medium ${color}`}>{t(label)}</h3>
                {debrief[key].join(' · ')}
              </div>
            ))}
          </section>
        )}
        <p role="status" className="sr-only">
          {pending?.isDebriefRequest ? t('interview.debriefLoading') : debrief && t('interview.debriefTitle')}
        </p>

        {/* Input Form */}
        <div className="p-4 md:p-6 pb-safe-or-3 border-t border-white/10 bg-black/30">
          <form onSubmit={(e) => { e.preventDefault(); submit(false); }} className="relative flex items-center mobile-input">
            <input
              ref={inputRef}
              aria-label={t('chatbot.message')}
              aria-invalid={tooLong}
              type="text"
              value={input}
              onChange={(e) => { setInput(e.target.value); setError(''); }}
              onFocus={scrollInputIntoView}
              placeholder={t('interview.placeholder')}
              autoComplete="off"
              enterKeyHint="send"
              className="w-full bg-white/5 border border-white/10 rounded-full pl-6 pr-14 py-4 text-base text-white placeholder-gray-500 focus:outline-none focus:border-white/30 focus:bg-white/10 transition-all shadow-inner"
            />
            <button
              type="submit"
              aria-label={t('chatbot.send')}
              disabled={!canAsk || !!pending}
              className={`absolute right-2 p-2.5 rounded-full ${gradientClass} text-white disabled:opacity-50 transition-all hover:scale-105 active:scale-95 shadow-lg`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default MockInterviewPage;
