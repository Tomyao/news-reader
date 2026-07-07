// server/server.js
// Express proxy for TheNewsApi. Keeps THENEWSAPI_TOKEN out of the browser entirely.

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const PORT = process.env.PORT || 5177;
const WEB_ORIGIN = process.env.WEB_ORIGIN || 'http://localhost:5176';
const THENEWSAPI_TOKEN = process.env.THENEWSAPI_TOKEN;

const NEWSAPI_BASE_URL = 'https://api.thenewsapi.com/v1/news/all';
const DEFAULT_CATEGORY = 'tech';
const RESULTS_LIMIT = 3;
const RECENCY_WINDOW_DAYS = 7;

function recentPublishedAfter() {
  const cutoff = new Date(Date.now() - RECENCY_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return cutoff.toISOString().slice(0, 10); // Y-m-d
}

const VALID_CATEGORIES = new Set([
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

const app = express();
app.use(cors({ origin: WEB_ORIGIN }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', tokenConfigured: Boolean(THENEWSAPI_TOKEN) });
});

app.get('/api/news/all', async (req, res) => {
  if (!THENEWSAPI_TOKEN) {
    console.error('[news-reader] THENEWSAPI_TOKEN is not set. Copy server/.env.example to server/.env and add a token.');
    return res.status(500).json({ error: 'Server is missing THENEWSAPI_TOKEN. Check the .env file.' });
  }

  const pageParam = Number.parseInt(req.query.page, 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const params = new URLSearchParams();
  params.set('api_token', THENEWSAPI_TOKEN);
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
        return res.status(429).json({ error: 'Daily request limit reached. Please try again tomorrow.' });
      }
      if (upstream.status === 401 || upstream.status === 403) {
        return res.status(upstream.status).json({ error: 'TheNewsApi authentication failed. Check the server token.' });
      }
      const message = (body && body.error && body.error.message) || 'Failed to fetch news.';
      return res.status(upstream.status).json({ error: message });
    }

    res.json(body);
  } catch (err) {
    console.error('[news-reader] Upstream request failed:', err.message);
    res.status(502).json({ error: 'Unable to reach TheNewsApi.' });
  }
});

app.listen(PORT, () => {
  console.log(`[news-reader] proxy server listening on http://localhost:${PORT}`);
});
