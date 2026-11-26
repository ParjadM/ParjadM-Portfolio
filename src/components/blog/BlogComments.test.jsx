import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import '../../i18n.js';

afterEach(() => vi.unstubAllEnvs());

it('only connects to giscus after the reader opens the configured comments', async () => {
  vi.stubEnv('VITE_GISCUS_REPO', 'local/fixture');
  vi.stubEnv('VITE_GISCUS_REPO_ID', 'fixture-repo');
  vi.stubEnv('VITE_GISCUS_CATEGORY_ID', 'fixture-category');
  const { BlogComments } = await import('./BlogComments.jsx');
  const { container } = render(<BlogComments postId="article" />);
  expect(container.querySelector('script')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /load comments/i }));
  expect(container.querySelector('script')).toHaveAttribute('src', 'https://giscus.app/client.js');
});
