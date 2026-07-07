// web/src/components/HeadlinesList.tsx
import type { TouchEvent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Article, NewsApiError, NewsResponse, fetchNewsAll } from '../lib/newsapi';

const PAGE_SIZE = 3;
const PLACEHOLDER_IMAGE = '/placeholder.png';
const SWIPE_THRESHOLD_PX = 50;

interface HeadlinesListProps {
  mode: 'live' | 'favorites';
  category: string;
  search: string;
  favorites: Article[];
  favoriteIds: Set<string>;
  onToggleFavorite: (article: Article) => void;
}

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups.length > 0 ? groups : [[]];
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function HeadlinesList({
  mode,
  category,
  search,
  favorites,
  favoriteIds,
  onToggleFavorite,
}: HeadlinesListProps) {
  // ---- Live (API-backed) pagination state ----
  const [livePage, setLivePage] = useState(1);
  const [liveIndex, setLiveIndex] = useState(0);
  const [liveArticles, setLiveArticles] = useState<Article[]>([]);
  const [found, setFound] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ---- Favorites (local, no network) pagination state ----
  const [favPage, setFavPage] = useState(1);
  const [favIndex, setFavIndex] = useState(0);

  const cache = useRef<Map<number, NewsResponse>>(new Map());
  const activeRequest = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const loadPage = useCallback(
    async (targetPage: number, isPrimary: boolean) => {
      const cached = cache.current.get(targetPage);
      if (cached) {
        if (isPrimary) {
          setLiveArticles(cached.articles);
          setFound(cached.meta.found);
          setLoading(false);
          setError(null);
        }
        return cached;
      }

      // Only primary (user-visible) requests participate in staleness tracking.
      // A background prefetch must never invalidate an in-flight primary request.
      const requestToken = isPrimary ? ++activeRequest.current : null;
      try {
        const result = await fetchNewsAll({ page: targetPage, category, search });
        cache.current.set(targetPage, result);
        if (isPrimary && requestToken === activeRequest.current) {
          setLiveArticles(result.articles);
          setFound(result.meta.found);
          setLoading(false);
          setError(null);
        }
        return result;
      } catch (err) {
        if (isPrimary && requestToken === activeRequest.current) {
          setLoading(false);
          setError(err instanceof NewsApiError ? err.message : 'Something went wrong. Please try again.');
        }
        return null;
      }
    },
    [category, search]
  );

  // Switching category/search clears current items and shows a full loading state.
  useEffect(() => {
    cache.current = new Map();
    activeRequest.current += 1;
    setLivePage(1);
    setLiveIndex(0);
    setLiveArticles([]);
    setFound(null);
    setError(null);
    setLoading(true);
    loadPage(1, true);
    // loadPage is stable per [category, search]; re-running on those is what we want.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, search]);

  // Prefetch the next page once the user reaches the 2nd article, and the
  // previous page once they land back on the 1st article of a later page.
  useEffect(() => {
    if (liveIndex === 1) {
      loadPage(livePage + 1, false);
    }
    if (liveIndex === 0 && livePage > 1) {
      loadPage(livePage - 1, false);
    }
  }, [liveIndex, livePage, loadPage]);

  const totalPages = found !== null ? Math.max(1, Math.ceil(found / PAGE_SIZE)) : null;

  const goNext = async () => {
    if (liveIndex < liveArticles.length - 1) {
      setLiveIndex((i) => i + 1);
      return;
    }
    let nextPage = livePage + 1;
    if (totalPages && nextPage > totalPages) nextPage = 1; // circular
    const result = await loadPage(nextPage, true);
    if (result) {
      setLivePage(nextPage);
      setLiveIndex(0);
    }
  };

  const goPrev = async () => {
    if (liveIndex > 0) {
      setLiveIndex((i) => i - 1);
      return;
    }
    let prevPage = livePage - 1;
    if (prevPage < 1) prevPage = totalPages ?? 1; // circular
    const result = await loadPage(prevPage, true);
    if (result) {
      setLivePage(prevPage);
      setLiveIndex(Math.max(0, result.articles.length - 1));
    }
  };

  const goFirst = async () => {
    const result = await loadPage(1, true);
    if (result) {
      setLivePage(1);
      setLiveIndex(0);
    }
  };

  // ---- Favorites pagination (local, no network) ----
  const favGroups = useMemo(() => chunk(favorites, PAGE_SIZE), [favorites]);

  useEffect(() => {
    setFavPage((p) => Math.min(p, favGroups.length));
    setFavIndex(0);
  }, [favGroups.length]);

  const favGoNext = () => {
    const currentGroup = favGroups[favPage - 1] ?? [];
    if (favIndex < currentGroup.length - 1) {
      setFavIndex((i) => i + 1);
      return;
    }
    setFavPage(favPage >= favGroups.length ? 1 : favPage + 1);
    setFavIndex(0);
  };

  const favGoPrev = () => {
    if (favIndex > 0) {
      setFavIndex((i) => i - 1);
      return;
    }
    const prevPage = favPage <= 1 ? favGroups.length : favPage - 1;
    setFavPage(prevPage);
    setFavIndex(Math.max(0, (favGroups[prevPage - 1]?.length ?? 1) - 1));
  };

  const favGoFirst = () => {
    setFavPage(1);
    setFavIndex(0);
  };

  const isFavoritesMode = mode === 'favorites';
  const displayArticles = isFavoritesMode ? favGroups[favPage - 1] ?? [] : liveArticles;
  const displayIndex = isFavoritesMode ? favIndex : liveIndex;
  const displayPage = isFavoritesMode ? favPage : livePage;
  const article = displayArticles[displayIndex];

  const handleNext = isFavoritesMode ? favGoNext : goNext;
  const handlePrev = isFavoritesMode ? favGoPrev : goPrev;
  const handleFirst = isFavoritesMode ? favGoFirst : goFirst;
  const handleDot = (i: number) => (isFavoritesMode ? setFavIndex(i) : setLiveIndex(i));

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    // Ignore mostly-vertical drags (scrolling) and short taps.
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) < Math.abs(deltaY)) return;

    if (deltaX < 0) {
      handleNext();
    } else {
      handlePrev();
    }
  };

  if (isFavoritesMode && favorites.length === 0) {
    return (
      <div className="state-panel" role="status">
        <p>You haven&apos;t saved any favorites yet.</p>
        <p className="state-panel__hint">Tap &ldquo;Save to Favorites&rdquo; on an article to find it here later.</p>
      </div>
    );
  }

  if (!isFavoritesMode && loading) {
    return (
      <div className="skeleton" role="status" aria-live="polite" aria-label="Loading articles">
        <div className="skeleton__media" />
        <div className="skeleton__line skeleton__line--title" />
        <div className="skeleton__line" />
        <div className="skeleton__line skeleton__line--short" />
      </div>
    );
  }

  if (!isFavoritesMode && error) {
    return (
      <div className="state-panel state-panel--error" role="alert">
        <p>{error}</p>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="state-panel" role="status">
        <p>No articles found.</p>
      </div>
    );
  }

  const isFav = favoriteIds.has(article.uuid);

  return (
    <div className="headlines">
      <article
        className="featured-card"
        aria-label="Featured article"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="featured-card__media">
          <img
            src={article.image_url || PLACEHOLDER_IMAGE}
            alt={article.title || 'Article image'}
            className="featured-card__image"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = PLACEHOLDER_IMAGE;
            }}
          />
          <div className="featured-card__overlay">
            <p className="featured-card__eyebrow">
              {(article.categories?.includes(category) ? category : article.categories?.[0]) ||
                category ||
                'news'}
            </p>
            <h1 className="featured-card__title">{article.title}</h1>
            <p className="featured-card__desc">{article.description || article.snippet}</p>
            <div className="featured-card__footer">
              <div className="featured-card__meta">
                <span>{article.source}</span>
                {article.published_at && (
                  <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>
                )}
              </div>
              <div className="featured-card__actions">
                <button
                  type="button"
                  className={`btn btn-favorite ${isFav ? 'is-active' : ''}`}
                  onClick={() => onToggleFavorite(article)}
                  aria-pressed={isFav}
                >
                  {isFav ? '★ Saved' : '☆ Save to Favorites'}
                </button>
                <a className="btn btn-primary" href={article.url} target="_blank" rel="noreferrer">
                  View Full Article →
                </a>
              </div>
            </div>
          </div>
        </div>
      </article>

      <nav className="pager" aria-label="Article pager">
        <div className="pager__row">
          <button type="button" className="pager__btn" onClick={handleFirst} aria-label="First page">
            «
          </button>
          <button type="button" className="pager__btn" onClick={handlePrev} aria-label="Previous article">
            ‹
          </button>
          <div className="pager__dots" role="tablist" aria-label="Articles on this page">
            {displayArticles.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                className={`pager__dot ${i === displayIndex ? 'is-active' : ''}`}
                onClick={() => handleDot(i)}
                aria-selected={i === displayIndex}
                aria-label={`Article ${(displayPage - 1) * PAGE_SIZE + i + 1}`}
              >
                {(displayPage - 1) * PAGE_SIZE + i + 1}
              </button>
            ))}
          </div>
          <button type="button" className="pager__btn" onClick={handleNext} aria-label="Next article">
            ›
          </button>
        </div>
        {isFavoritesMode && favGroups.length > 1 && (
          <p className="pager__pageinfo" aria-live="polite">
            Page {displayPage} of {favGroups.length}
          </p>
        )}
      </nav>
    </div>
  );
}
