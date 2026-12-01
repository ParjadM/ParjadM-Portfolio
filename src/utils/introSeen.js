import { hasConsent } from './consentManager.js';

const INTRO_SEEN_KEY = 'parjadm_intro_seen';
let memoryIntroSeen = false;

export function hasSeenIntro() {
  if (memoryIntroSeen) return true;
  if (!hasConsent('preferences')) return false;
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  memoryIntroSeen = true;
  if (!hasConsent('preferences')) return;
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function __resetIntroSeenForTests() {
  memoryIntroSeen = false;
}
