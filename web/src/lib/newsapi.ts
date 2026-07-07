// web/src/lib/newsapi.ts
// Thin client for the Express proxy at /api/news/all. The browser never
// talks to TheNewsApi (or sees a token) directly.

export interface Article {
  uuid: string;
  title: string;
  description: string;
  snippet?: string;
  url: string;
  image_url?: string;
  published_at: string;
  source: string;
  categories?: string[];
}

export interface NewsMeta {
  found: number;
  returned: number;
  limit: number;
  page: number;
}

export interface NewsResponse {
  articles: Article[];
  meta: NewsMeta;
}

export const CATEGORIES = [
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
] as const;

export type Category = (typeof CATEGORIES)[number];

export const DEFAULT_CATEGORY: Category = 'tech';

export class NewsApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'NewsApiError';
    this.status = status;
  }
}

export async function fetchNewsAll(params: {
  page: number;
  category?: string;
  search?: string;
}): Promise<NewsResponse> {
  const query = new URLSearchParams();
  query.set('page', String(params.page));

  const trimmedSearch = params.search?.trim();
  if (trimmedSearch) {
    query.set('search', trimmedSearch);
  } else {
    query.set('categories', params.category || DEFAULT_CATEGORY);
  }

  const url = `/api/news/all?${query.toString()}`;
  // The proxied URL never contains a token - it's safe to log client-side.
  console.log(`[news-reader] fetching: ${url}`);

  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new NewsApiError('Network error reaching the news proxy. Is the server running?', 0);
  }

  if (!res.ok) {
    if (res.status === 429) {
      throw new NewsApiError('Daily request limit reached. Please try again tomorrow.', 429);
    }
    if (res.status === 401 || res.status === 403) {
      throw new NewsApiError('TheNewsApi authentication failed. Check the server token.', res.status);
    }
    let message = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // response body wasn't JSON - fall back to the generic message
    }
    throw new NewsApiError(message, res.status);
  }

  const body = await res.json();
  return {
    articles: body.data ?? [],
    meta: body.meta ?? { found: 0, returned: 0, limit: 3, page: params.page },
  };
}
