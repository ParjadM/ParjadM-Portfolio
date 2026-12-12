import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AssistantWidget } from './AssistantWidget.jsx';
import { AIAssistantApp } from './AIAssistantApp.jsx';
import { useAssistantVoice } from './useAssistantVoice.js';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: key => key, i18n: { language: 'fr' } }),
}));

function Desktop({ minimized = false, loading = false }) {
    const [opened, setOpened] = useState(false);
    const voice = useAssistantVoice(opened && !minimized);
    return (
        <>
            <AssistantWidget onOpen={() => setOpened(true)} voice={voice} />
            {opened && !loading && <AIAssistantApp voice={voice} />}
        </>
    );
}

function mockRecognition() {
    const session = { start: vi.fn(), abort: vi.fn(), stop: vi.fn() };
    vi.stubGlobal('SpeechRecognition', function Recognition() { return session; });
    return session;
}

afterEach(() => vi.unstubAllGlobals());

describe('ParjadOS assistant', () => {
    it('opens without microphone access and appends dictation for review before sending', () => {
        vi.stubGlobal('fetch', vi.fn());
        const session = mockRecognition();
        render(<Desktop />);
        fireEvent.click(screen.getByText('chatbot.title'));
        expect(session.start).not.toHaveBeenCalled();
        const input = screen.getByRole('textbox');
        fireEvent.change(input, { target: { value: 'Bonjour' } });
        const form = within(input.closest('form'));
        fireEvent.click(form.getByRole('button', { name: 'chatbot.voiceInput' }));
        expect(session.start).toHaveBeenCalledOnce();
        expect(session.lang).toBe('fr-CA');
        fireEvent.click(form.getByRole('button', { name: 'os.stopDictation' }));
        expect(session.stop).toHaveBeenCalledOnce();
        act(() => {
            session.onresult({ results: [[{ transcript: 'Parjad' }]], resultIndex: 0 });
            session.onend();
        });
        expect(input).toHaveValue('Bonjour Parjad');
        expect(fetch).not.toHaveBeenCalled();
    });

    it('retains a result during lazy loading and ignores late events after minimizing', () => {
        const session = mockRecognition();
        const { rerender } = render(<Desktop loading />);
        fireEvent.click(screen.getByRole('button', { name: 'chatbot.voiceInput' }));
        act(() => {
            session.onresult({ results: [[{ transcript: 'Projet' }]], resultIndex: 0 });
            session.onend();
        });
        rerender(<Desktop />);
        const input = screen.getByRole('textbox');
        expect(input).toHaveValue('Projet');
        fireEvent.click(within(input.closest('form')).getByRole('button', { name: 'chatbot.voiceInput' }));
        rerender(<Desktop minimized />);
        expect(session.abort).toHaveBeenCalledOnce();
        act(() => session.onresult({ results: [[{ transcript: 'late' }]], resultIndex: 0 }));
        expect(input).toHaveValue('Projet');
    });

    it('keeps typing available if permission is denied', () => {
        const session = mockRecognition();
        render(<Desktop />);
        fireEvent.click(screen.getByRole('button', { name: 'chatbot.voiceInput' }));
        act(() => session.onerror({ error: 'not-allowed' }));
        expect(screen.getByRole('status')).toHaveTextContent('chatbot.micBlocked');
        expect(screen.getByRole('textbox')).toBeEnabled();
    });

    it('falls back to text when speech recognition is unavailable', () => {
        render(<Desktop />);
        fireEvent.click(screen.getByRole('button', { name: 'chatbot.voiceInput' }));
        expect(screen.getByRole('status')).toHaveTextContent('chatbot.voiceUnavailable');
        expect(screen.getByRole('textbox')).toBeEnabled();
    });
});
