import { stripLocalePrefix } from '../utils/i18nRouting.js';

// Google's documentation uses an all-zero placeholder.
export const publisherIdPattern = /^pub-(?!0{16}$)\d{16}$/;

// Article IDs must be reviewed individually before they become inventory.
export function isEditorialPlacement(pathname, articleId, reviewedIds = '') {
  const isGuide = stripLocalePrefix(pathname) === '/guides/browser-labs';
  const reviewed = reviewedIds.split(',').map((id) => id.trim());
  const isReviewedArticle = Boolean(articleId) && pathname === `/blog/${articleId}` && reviewed.includes(articleId);
  return isGuide || isReviewedArticle;
}

export function getEditorialUnit(pathname, articleId, env = import.meta.env) {
  const publisher = env.VITE_ADSENSE_PUBLISHER_ID;
  const slot = env.VITE_ADSENSE_EDITORIAL_SLOT;
  if (env.VITE_ADSENSE_ENABLED !== 'true' || !publisherIdPattern.test(publisher) || !/^\d{10}$/.test(slot)) return null;
  if (!isEditorialPlacement(pathname, articleId, env.VITE_ADSENSE_ARTICLE_IDS)) return null;
  return { client: `ca-${publisher}`, slot };
}
