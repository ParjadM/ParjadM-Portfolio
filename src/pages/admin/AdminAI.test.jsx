import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { adminJson } from '../../utils/adminApi.js';
import { AdminAIManager } from './AdminAIManager.jsx';
import { AdminInterviewManager } from './AdminInterviewManager.jsx';
import { AdminAICostDashboard } from './AdminAICostDashboard.jsx';

vi.mock('../../utils/adminApi.js', () => ({ adminJson: vi.fn() }));
vi.mock('./AdminContext.jsx', () => ({ useAdmin: () => ({ showToast: vi.fn() }) }));

describe('AI administration', () => {
  beforeEach(() => adminJson.mockReset());

  it.each([
    [AdminAIManager, 'AI knowledge base', '/api/admin/ai-knowledge'],
    [AdminInterviewManager, 'Interview knowledge base', '/api/admin/ai-knowledge?key=interview'],
  ])('keeps the editor closed until %s has loaded', async (Editor, label, endpoint) => {
    adminJson.mockRejectedValueOnce(new Error('Read failed'))
      .mockResolvedValueOnce({ content: 'Existing facts' })
      .mockResolvedValueOnce({ ok: true });
    render(<Editor />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Read failed');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    const editor = await screen.findByRole('textbox', { name: label });
    expect(editor).toHaveValue('Existing facts');
    expect(editor).toHaveAccessibleDescription(/Google Gemini/);
    expect(adminJson).toHaveBeenLastCalledWith(endpoint, expect.any(Object));
    const save = screen.getByRole('button', { name: 'Save' });
    fireEvent.change(editor, { target: { value: 'é'.repeat(16_001) } });
    expect(editor).toBeInvalid();
    expect(save).toBeDisabled();
    fireEvent.change(editor, { target: { value: 'Public facts' } });
    fireEvent.click(save);
    expect(adminJson).toHaveBeenLastCalledWith(endpoint, { method: 'PUT', body: JSON.stringify({ content: 'Public facts' }) });
  });

  it('recovers a failed dashboard request and keeps the selected range', async () => {
    const stats = {
      model: 'test-model',
      global: { count: 3, limit: 20 },
      today: { gemini: 2, free: 5, cacheHitRate: 75, byFeature: {} },
      series: [],
      topTopics: [],
    };
    adminJson.mockResolvedValueOnce(stats)
      .mockRejectedValueOnce(new Error('Read failed'))
      .mockResolvedValueOnce(stats);
    render(<AdminAICostDashboard />);
    fireEvent.change(await screen.findByRole('combobox'), { target: { value: '30' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('combobox')).toHaveValue('30');
    expect(adminJson).toHaveBeenLastCalledWith('/api/admin/ai/stats?range=30', expect.any(Object));
    expect(screen.getByText('75%')).toBeVisible();
  });
});
