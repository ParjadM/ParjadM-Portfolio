import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

// Keep recognition outside the lazy app so the widget can start it directly
// from a click, and retain the first result until the editor mounts.
export function useAssistantVoice(visible, { continuous = false } = {}) {
    const { t, i18n } = useTranslation();
    const recognition = useRef(null);
    const [listening, setListening] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);
    const SpeechRecognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

    const abort = useCallback(() => {
        const session = recognition.current;
        recognition.current = null;
        session?.abort();
        setListening(false);
    }, []);

    useEffect(() => {
        if (!visible) {
            abort();
            setError('');
            setResult(null);
        }
    }, [visible, abort]);

    useEffect(() => {
        const onVisibilityChange = () => { if (document.hidden) abort(); };
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            abort();
        };
    }, [abort]);

    const toggle = () => {
        if (!SpeechRecognition) {
            setError(t('chatbot.voiceUnavailable'));
            return;
        }
        setError('');
        try {
            if (recognition.current) {
                recognition.current.stop();
                return;
            }
            const session = new SpeechRecognition();
            recognition.current = session;
            session.lang = i18n.language?.startsWith('fr') ? 'fr-CA' : 'en-CA';
            session.continuous = continuous;
            session.interimResults = false;
            session.onresult = event => {
                if (recognition.current !== session) return;
                const text = Array.from(event.results).slice(event.resultIndex)
                    .filter(result => result.isFinal !== false)
                    .map(result => result[0]?.transcript?.trim()).filter(Boolean).join(' ');
                if (text) setResult({ text });
            };
            session.onend = () => {
                if (recognition.current !== session) return;
                recognition.current = null;
                setListening(false);
            };
            session.onerror = event => {
                if (recognition.current !== session) return;
                if (event.error !== 'aborted') {
                    setError(event.error === 'not-allowed' ? t('chatbot.micBlocked') : t('chatbot.voiceFailed'));
                }
                session.onend();
            };
            setListening(true);
            session.start();
        } catch {
            abort();
            setError(t('chatbot.voiceFailed'));
        }
    };

    return {
        supported: !!SpeechRecognition,
        listening, error, result, toggle,
        label: listening ? t('os.stopDictation') : t('chatbot.voiceInput'),
    };
}
