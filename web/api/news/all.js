// web/api/news/all.js
// Vercel serverless function for GET /api/news/all - the production
// equivalent of server/server.js's route, running same-origin with the
// static site so no CORS or dev proxy is needed.
import {
  NEWSAPI_BASE_URL,
  DEFAULT_CATEGORY,
  VALID_CATEGORIES,
  RESULTS_LIMIT,
  recentPublishedAfter,
} from '../_lib/newsProxy.js';

export default async function handler(req, res) {
  const token = process.env.THENEWSAPI_TOKEN;
  if (!token) {
    console.error('[news-reader] THENEWSAPI_TOKEN is not set. Add it in the Vercel project Environment Variables.');
    res.status(500).json({ error: 'Server is missing THENEWSAPI_TOKEN. Check the environment configuration.' });
    return;
  }

  const pageParam = Number.parseInt(req.query.page, 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const params = new URLSearchParams();
  params.set('api_token', token);
  params.set('language', 'en');
  params.set('limit', String(RESULTS_LIMIT));
  params.set('page', String(page));
  // Only surface recent articles and put the newest ones first - without this,
  // keyword search ranks by relevance and can easily surface years-old stories.
  params.set('published_after', recentPublishedAfter());
  params.set('sort', 'published_on');

  // Search vs category rule: search wins and categories is omitted entirely.
  if (search) {
    params.set('search', search);
  } else {
    const requested = typeof req.query.categories === 'string' ? req.query.categories : DEFAULT_CATEGORY;
    const category = VALID_CATEGORIES.has(requested) ? requested : DEFAULT_CATEGORY;
    params.set('categories', category);
  }

  const targetUrl = `${NEWSAPI_BASE_URL}?${params.toString()}`;
  // Never log the raw token - mask it before printing.
  const loggableUrl = targetUrl.replace(/api_token=[^&]+/, 'api_token=***');
  console.log(`[news-reader] -> ${loggableUrl}`);

  try {
    const upstream = await fetch(targetUrl);
    const body = await upstream.json();

    if (!upstream.ok) {
      if (upstream.status === 429) {
        res.status(429).json({ error: 'Daily request limit reached. Please try again tomorrow.' });
        return;
      }
      if (upstream.status === 401 || upstream.status === 403) {
        res.status(upstream.status).json({ error: 'TheNewsApi authentication failed. Check the server token.' });
        return;
      }
      const message = (body && body.error && body.error.message) || 'Failed to fetch news.';
      res.status(upstream.status).json({ error: message });
      return;
    }

    res.status(200).json(body);
  } catch (err) {
    console.error('[news-reader] Upstream request failed:', err.message);
    res.status(502).json({ error: 'Unable to reach TheNewsApi.' });
  }
}
