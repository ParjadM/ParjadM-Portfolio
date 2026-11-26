import { publisherIdPattern } from '../src/config/advertising.js';

// Emit the Google direct-seller declaration independently of ad serving.
export function adsTxt() {
  let publisher;
  return {
    name: 'ads-txt',
    apply: 'build',
    configResolved(config) {
      publisher = config.env.VITE_ADSENSE_PUBLISHER_ID;
    },
    generateBundle() {
      if (!publisher) return;
      if (!publisherIdPattern.test(publisher)) throw new Error('VITE_ADSENSE_PUBLISHER_ID must contain the pub- ID supplied by your AdSense account.');
      this.emitFile({ type: 'asset', fileName: 'ads.txt', source: `google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n` });
    },
  };
}
