import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import '../../i18n.js';
import { WeatherApp } from './WeatherApp.jsx';

afterEach(() => vi.unstubAllGlobals());

it('loads the default forecast before asking to share rounded coordinates', async () => {
  const request = vi.fn(async (url) => Response.json(url.includes('nominatim')
    ? { address: { city: 'Toronto' } }
    : { current: { temperature_2m: 54, weather_code: 1 } }));
  const getCurrentPosition = vi.fn((onSuccess) => onSuccess({ coords: { latitude: 43.65321, longitude: -79.38318 } }));
  vi.stubGlobal('fetch', request);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition } }));
  render(<WeatherApp />);
  const share = await screen.findByRole('button', { name: /share location/i });
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toContain('latitude=40.7128');
  fireEvent.click(share);
  await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  expect(request.mock.calls[1][0]).toContain('lat=43.65&lon=-79.38');
  expect(request.mock.calls[2][0]).toContain('latitude=43.65&longitude=-79.38');
});
