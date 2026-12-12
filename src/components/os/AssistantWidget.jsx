import React from 'react';
import { AudioLines, Mic, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './AssistantWidget.css';

const wave = [6, 10, 18, 33, 54, 32, 16, 42, 68, 100, 74, 43, 22, 33, 42, 30, 19, 31, 51, 67, 43, 24, 15, 9, 6];

export function AssistantWidget({ onOpen, voice }) {
    const { t } = useTranslation();
    return (
        <div className="os-assistant-widget">
            <button type="button" className="os-assistant-open" onClick={onOpen}>
                <span className="os-assistant-title">
                    <AudioLines aria-hidden="true" strokeWidth={2.75} />
                    {t('chatbot.title')}
                </span>
                <span className="os-assistant-wave" aria-hidden="true">
                    {wave.map((height, index) => (
                        <span key={index} style={{ height: height + '%', animationDelay: -index * 0.13 + 's' }} />
                    ))}
                </span>
            </button>
            <button
                type="button"
                className="os-assistant-mic"
                aria-label={voice.label}
                title={voice.supported ? voice.label : t('chatbot.voiceUnavailable')}
                aria-pressed={voice.listening}
                onClick={() => { onOpen(); voice.toggle(); }}
            >
                {voice.listening ? <Square size={18} fill="currentColor" /> : <Mic size={25} />}
            </button>
        </div>
    );
}
