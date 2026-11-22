import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import '../i18n.js';
import { ContactSection } from './ContactSection.jsx';

afterEach(() => vi.unstubAllGlobals());

it('retains the draft after an HTML fallback and announces a confirmed retry', async () => {
    const request = vi.fn()
        .mockResolvedValueOnce(new Response('<html>Portfolio</html>'))
        .mockResolvedValueOnce(Response.json({ ok: true }));
    vi.stubGlobal('fetch', request);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<HelmetProvider><MemoryRouter><ContactSection /></MemoryRouter></HelmetProvider>);

    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Sam' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'sam@example.com' } });
    fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: 'Portfolio' } });
    const message = screen.getByLabelText(/Message/);
    fireEvent.change(message, { target: { value: 'Hello there!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/failed/i);
    expect(message).toHaveValue('Hello there!');
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/success/i));
    expect(message).toHaveValue('');
    expect(request).toHaveBeenCalledTimes(2);
});
