import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, User, Loader2, Mic, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getAccent } from '../../utils/themeTokens.js';

export const AIAssistantApp = ({ theme, voice }) => {
    const { t } = useTranslation();
    const accentTokens = getAccent(theme);
    const [messages, setMessages] = useState([
        { role: 'model', parts: [{ text: t('chatbot.greetingOsCli') }] }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const lastResult = useRef(null);

    useEffect(() => {
        if (!voice.result || voice.result === lastResult.current) return;
        lastResult.current = voice.result;
        const { text } = voice.result;
        setInput(draft => draft ? `${draft} ${text}` : text);
    }, [voice.result]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView?.({ block: 'nearest' });
    }, [messages]);

    const handleSend = async (e) => {
        e?.preventDefault();
        if (!input.trim() || isLoading || voice.listening) return;

        const userText = input.trim();
        setInput('');
        
        const newMessages = [
            ...messages,
            { role: 'user', parts: [{ text: userText }] }
        ];
        
        setMessages(newMessages);
        setIsLoading(true);

        try {
            const apiUrl = import.meta.env.VITE_API_URL || '';
            const res = await fetch(`${apiUrl}/api/ai/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    messages: newMessages.map(m => ({
                        role: m.role,
                        parts: m.parts
                    })),
                    pageContext: { type: 'page', pathname: '/os' },
                })
            });

            const data = await res.json();
            
            if (res.ok) {
                setMessages(prev => [
                    ...prev,
                    { role: 'model', parts: [{ text: data.reply }] }
                ]);
            } else {
                setMessages(prev => [
                    ...prev,
                    { role: 'model', parts: [{ text: data.error || t('chatbot.replyFailed') }] }
                ]);
            }
        } catch (err) {
            setMessages(prev => [
                ...prev,
                { role: 'model', parts: [{ text: t('chatbot.replyFailed') }] }
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            handleSend();
        }
    };

    const getThemeColor = () => `${accentTokens.text} ${accentTokens.bgSoft}`;
    const getThemeIconColor = () => accentTokens.text;

    return (
        <div className="flex flex-col h-full w-full bg-[#05111c] text-gray-200">
            {/* Header */}
            <div className="px-4 py-2 border-b border-white/10 flex items-center space-x-3 bg-[#06141e]">
                <div className={`p-2 rounded-lg ${getThemeColor()}`}>
                    <Bot className="w-5 h-5" />
                </div>
                <div>
                    <h2 className="font-bold text-white tracking-wide">{t('chatbot.title')}</h2>
                    <p className="text-xs text-gray-400">Gemini</p>
                </div>
            </div>

            {/* Chat History */}
            <div className="flex-1 min-h-16 overflow-y-auto p-4 space-y-4" role="log" aria-label={t('chatbot.conversation')}>
                {messages.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    return (
                        <div key={idx} className={`flex items-start space-x-3 ${isUser ? 'flex-row-reverse space-x-reverse' : ''}`}>
                            <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${isUser ? 'bg-gray-700' : 'bg-gray-800 border border-white/10'}`}>
                                {isUser ? <User className="w-4 h-4 text-gray-300" /> : <Bot className={`w-4 h-4 ${getThemeIconColor()}`} />}
                            </div>
                            <div className={`max-w-[75%] px-4 py-2 rounded-2xl ${isUser ? 'bg-white/10 text-white rounded-tr-none' : 'bg-gray-800 text-gray-200 rounded-tl-none border border-white/5'}`}>
                                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{msg.parts[0].text}</p>
                            </div>
                        </div>
                    );
                })}
                {isLoading && (
                    <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-800 border border-white/10 flex items-center justify-center">
                            <Bot className={`w-4 h-4 ${getThemeIconColor()}`} />
                        </div>
                        <div className="px-4 py-3 rounded-2xl bg-gray-800 text-gray-200 rounded-tl-none border border-white/5 flex items-center space-x-2">
                            <Loader2 className="w-4 h-4 motion-safe:animate-spin text-gray-400" />
                            <span className="text-sm text-gray-400">…</span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-3 bg-[#06141e] border-t border-white/10">
                <p role="status" className="text-xs text-emerald-200 mb-2 empty:hidden">
                    {voice.listening ? t('os.listening') : voice.error}
                </p>
                <form onSubmit={handleSend} className="flex items-center gap-1">
                    {voice.supported && (
                        <button
                            type="button"
                            onClick={voice.toggle}
                            aria-label={voice.label}
                            aria-pressed={voice.listening}
                            title={voice.label}
                            className="grid place-items-center w-11 h-11 shrink-0 rounded-full text-teal-300 hover:bg-teal-400/10 aria-pressed:bg-red-500/20 aria-pressed:text-red-200"
                        >
                            {voice.listening ? <Square size={16} fill="currentColor" /> : <Mic size={20} />}
                        </button>
                    )}
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        aria-label={t('chatbot.message')}
                        placeholder={t('chatbot.placeholder')}
                        className="min-w-0 flex-1 bg-black/25 border border-slate-600 rounded-xl px-3 py-3 text-sm text-white placeholder-gray-400 focus:border-teal-300 resize-none"
                        rows={input.length > 40 ? 3 : 1}
                    />
                    <button 
                        type="submit"
                        aria-label={t('chatbot.send')}
                        disabled={!input.trim() || isLoading || voice.listening}
                        className="grid place-items-center w-11 h-11 shrink-0 rounded-full text-teal-300 hover:bg-white/10 disabled:text-gray-500"
                    >
                        <Send className="w-4 h-4" />
                    </button>
                </form>
            </div>
        </div>
    );
};
