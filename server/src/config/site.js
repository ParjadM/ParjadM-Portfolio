import { SITE_URL as canonicalOrigin } from '../../../src/config/site.js';

// Keep an existing apex-valued deployment setting aligned with the public host.
const configured = process.env.SITE_URL?.replace(/\/+$/, '');
export const SITE_URL = !configured || configured === 'https://parjadm.ca' ? canonicalOrigin : configured;
export const SITE_NAME = process.env.SITE_NAME || 'Parjad Minooei';
