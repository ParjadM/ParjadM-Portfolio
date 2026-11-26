import { afterEach, describe, expect, it, vi } from 'vitest';
import { adsTxt } from '../../scripts/ads-txt.mjs';
import { getEditorialUnit, isEditorialPlacement } from './advertising.js';
import { getAdvertisingConsent, installAdvertisingConsentProvider, openAdvertisingChoices, subscribeToAdvertisingConsent } from '../utils/advertisingConsent.js';

describe('editorial inventory', () => {
  it('requires the explicit enable flag and valid account configuration', () => {
    expect(getEditorialUnit('/guides/browser-labs', undefined, {})).toBeNull();
    expect(getEditorialUnit('/guides/browser-labs', undefined, { VITE_ADSENSE_ENABLED: 'true' })).toBeNull();
  });

  it('allows the guide in both languages and individually reviewed, loaded articles', () => {
    expect(isEditorialPlacement('/fr/guides/browser-labs')).toBe(true);
    expect(isEditorialPlacement('/guides/browser-labs')).toBe(true);
    expect(isEditorialPlacement('/blog/reviewed', 'reviewed', 'second, reviewed')).toBe(true);
    expect(isEditorialPlacement('/blog/reviewed', undefined, 'reviewed')).toBe(false);
    expect(isEditorialPlacement('/blog/unreviewed', 'unreviewed', 'reviewed')).toBe(false);
    expect(isEditorialPlacement('/fr/blog/reviewed', 'reviewed', 'reviewed')).toBe(false);
  });

  it('excludes portfolio, applications, directories, privacy and error screens', () => {
    for (const path of ['/', '/about', '/resume', '/contact', '/projects', '/projects/cameraFx', '/algorithm-memorizer', '/blog', '/tech-news', '/privacy', '/missing']) {
      expect(isEditorialPlacement(path)).toBe(false);
      expect(isEditorialPlacement('/fr' + path)).toBe(false);
    }
  });

  it('emits no seller declaration without an ID and rejects malformed IDs', () => {
    const plugin = adsTxt();
    const emitFile = vi.fn();
    plugin.configResolved({ env: {} });
    plugin.generateBundle.call({ emitFile });
    expect(emitFile).not.toHaveBeenCalled();
    plugin.configResolved({ env: { VITE_ADSENSE_PUBLISHER_ID: 'pending' } });
    expect(() => plugin.generateBundle.call({ emitFile })).toThrow(/publisher_id/i);
    expect(emitFile).not.toHaveBeenCalled();
  });
});

describe('advertising consent', () => {
  afterEach(() => installAdvertisingConsentProvider(null));
  it('blocks absent, incomplete and failing providers', () => {
    expect(getAdvertisingConsent()).toBe('unavailable');
    installAdvertisingConsentProvider({ canRequestAds: () => true });
    expect(getAdvertisingConsent()).toBe('unavailable');
    installAdvertisingConsentProvider({ canRequestAds: () => { throw new Error('CMP is offline'); }, subscribe: () => () => {}, openChoices: vi.fn() });
    expect(getAdvertisingConsent()).toBe('blocked');
  });

  it('propagates changes, including withdrawal, and reopens provider choices', () => {
    let granted = false;
    let onDecision;
    const unsubscribe = vi.fn();
    const openChoices = vi.fn();
    const listener = vi.fn();
    const stop = subscribeToAdvertisingConsent(listener);
    installAdvertisingConsentProvider({
      canRequestAds: () => granted, openChoices,
      subscribe: (callback) => { onDecision = callback; return unsubscribe; },
    });
    expect(getAdvertisingConsent()).toBe('blocked');
    granted = true;
    onDecision();
    expect(getAdvertisingConsent()).toBe('granted');
    granted = false;
    onDecision();
    expect(getAdvertisingConsent()).toBe('blocked');
    openAdvertisingChoices();
    expect(openChoices).toHaveBeenCalledOnce();
    installAdvertisingConsentProvider(null);
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledTimes(4);
    stop();
  });
});
