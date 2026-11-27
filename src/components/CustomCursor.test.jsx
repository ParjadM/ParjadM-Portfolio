import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { CustomCursor } from './CustomCursor.jsx';

describe('CustomCursor', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = setTimeout(() => cb(performance.now()), 0);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => clearTimeout(id));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
    document.body.classList.remove('custom-cursor-active');
  });

  it('uses high-contrast dark ink on light mode and phosphor green on terminal mode', () => {
    const { rerender } = render(<CustomCursor theme="emerald" darkMode={false} cursorStyle="minimal" />);
    const rootLight = document.querySelector('.custom-cursor-root');
    expect(rootLight.dataset.mode).toBe('light');
    expect(rootLight.style.getPropertyValue('--cursor-fg')).toBe('#0f172a');
    expect(rootLight.style.getPropertyValue('--cursor-accent')).toBe('#059669');

    rerender(<CustomCursor theme="green" darkMode={true} cursorStyle="accent" />);
    const rootTerminal = document.querySelector('.custom-cursor-root');
    expect(rootTerminal.dataset.mode).toBe('dark');
    expect(rootTerminal.style.getPropertyValue('--cursor-accent')).toBe('#4ade80');
  });

  it('stays hidden until pointer movement and hides over text inputs', async () => {
    const { getByLabelText, getByRole } = render(
      <>
        <button type="button">Action</button>
        <input aria-label="Search" type="text" />
        <CustomCursor theme="emerald" darkMode={true} cursorStyle="professional" />
      </>,
    );

    const root = document.querySelector('.custom-cursor-root');
    expect(root.style.opacity).toBe('0');
    expect(document.body.classList.contains('custom-cursor-active')).toBe(true);

    await act(async () => {
      getByRole('button').dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 120, clientY: 80 }));
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(root.style.opacity).toBe('1');
    expect(root.dataset.hover).toBe('true');

    await act(async () => {
      getByLabelText('Search').dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 160, clientY: 110 }));
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(root.style.opacity).toBe('0');
    expect(root.dataset.hover).toBe('false');
  });

  it('does not render when using the native pointer or reduced motion', () => {
    const { rerender } = render(<CustomCursor theme="emerald" cursorStyle="native" />);
    expect(document.querySelector('.custom-cursor-root')).toBeNull();
    expect(document.body.classList.contains('custom-cursor-active')).toBe(false);

    rerender(<CustomCursor theme="emerald" reducedMotion={true} cursorStyle="accent" />);
    expect(document.querySelector('.custom-cursor-root')).toBeNull();
  });
});
