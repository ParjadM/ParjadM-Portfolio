import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { useFocusTrap } from './useFocusTrap.js';

const TrapPanel = ({ active, onEscape, returnFocusTo }) => {
    const trapRef = useFocusTrap(active, onEscape, returnFocusTo);
    return (
        <div ref={trapRef} data-testid="panel">
            <button type="button">First</button>
            <button type="button">Second</button>
        </div>
    );
};

describe('useFocusTrap', () => {
    it('focuses the first focusable element when activated', () => {
        const { getByText } = render(<TrapPanel active onEscape={() => {}} />);
        expect(document.activeElement).toBe(getByText('First'));
    });

    it('calls onEscape when Escape is pressed', () => {
        const onEscape = vi.fn();
        render(<TrapPanel active onEscape={onEscape} />);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onEscape).toHaveBeenCalledTimes(1);
    });

    it('wraps Tab from last to first focusable', () => {
        const { getByText } = render(<TrapPanel active onEscape={() => {}} />);
        getByText('Second').focus();
        fireEvent.keyDown(document, { key: 'Tab' });
        expect(document.activeElement).toBe(getByText('First'));
    });

    it('wraps Shift+Tab from first to last focusable', () => {
        const { getByText } = render(<TrapPanel active onEscape={() => {}} />);
        getByText('First').focus();
        fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
        expect(document.activeElement).toBe(getByText('Second'));
    });

    it('ignores hidden focusable elements when trapping', () => {
        const HiddenTrap = ({ active }) => {
            const trapRef = useFocusTrap(active, () => {});
            return (
                <div ref={trapRef} data-testid="panel">
                    <button type="button" style={{ display: 'none' }}>Hidden</button>
                    <button type="button">Visible</button>
                </div>
            );
        };
        const { getByText } = render(<HiddenTrap active />);
        expect(document.activeElement).toBe(getByText('Visible'));
    });

    it('restores focus to the previously focused element when deactivated', () => {
        const outside = document.createElement('button');
        outside.textContent = 'Outside';
        document.body.appendChild(outside);
        outside.focus();

        const { rerender, getByText } = render(<TrapPanel active onEscape={() => {}} />);
        expect(document.activeElement).toBe(getByText('First'));
        rerender(<TrapPanel active={false} onEscape={() => {}} />);
        expect(document.activeElement).toBe(outside);
        outside.remove();
    });

    it('restores the opener when focus moved while the dialog was loading', () => {
        const outside = render(<><button type="button">Open settings</button><button type="button">Page action</button></>);
        const opener = outside.getByRole('button', { name: 'Open settings' });
        outside.getByRole('button', { name: 'Page action' }).focus();

        const panel = render(<TrapPanel active onEscape={() => {}} returnFocusTo={opener} />);
        panel.unmount();
        expect(document.activeElement).toBe(opener);
    });
});
