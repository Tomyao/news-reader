// web/api/_lib/newsProxy.js
// Shared helpers for the Vercel serverless functions under /api.
// Mirrors server/server.js's logic - kept separate because these run as ES
// modules on Vercel, while the local dev proxy (server/) is CommonJS/Express.

export const NEWSAPI_BASE_URL = 'https://api.thenewsapi.com/v1/news/all';
export const DEFAULT_CATEGORY = 'tech';
export const RESULTS_LIMIT = 3;
export const RECENCY_WINDOW_DAYS = 7;

export const VALID_CATEGORIES = new Set([
  'tech',
  'general',
  'science',
  'sports',
  'business',
  'health',
  'entertainment',
  'politics',
  'food',
  'travel',
]);

export function recentPublishedAfter() {
  const cutoff = new Date(Date.now() - RECENCY_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return cutoff.toISOString().slice(0, 10); // Y-m-d
}
