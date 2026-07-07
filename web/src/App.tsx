// web/src/App.tsx
import type { KeyboardEvent } from 'react';
import { useMemo, useState } from 'react';
import HeadlinesList from './components/HeadlinesList';
import { Article, CATEGORIES, Category, DEFAULT_CATEGORY } from './lib/newsapi';
import './styles.css';

const FAVORITES_KEY = 'news-reader:favorites';

function loadFavorites(): Article[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as Article[]) : [];
  } catch {
    return [];
  }
}

function saveFavorites(favorites: Article[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // localStorage unavailable (e.g. private browsing) - fail silently
  }
}

export default function App() {
  const [category, setCategory] = useState<Category>(DEFAULT_CATEGORY);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favorites, setFavorites] = useState<Article[]>(() => loadFavorites());

  const favoriteIds = useMemo(() => new Set(favorites.map((a) => a.uuid)), [favorites]);

  const handleToggleFavorite = (article: Article) => {
    setFavorites((prev) => {
      const exists = prev.some((a) => a.uuid === article.uuid);
      const next = exists ? prev.filter((a) => a.uuid !== article.uuid) : [...prev, article];
      saveFavorites(next);
      return next;
    });
  };

  const handleSelectCategory = (next: Category) => {
    setCategory(next);
    setSearchDraft('');
    setSearch('');
    setShowFavorites(false);
    setFiltersOpen(false);
  };

  const handleSearchChange = (value: string) => {
    setSearchDraft(value);
  };

  const commitSearch = () => {
    setSearch(searchDraft.trim());
    setShowFavorites(false);
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitSearch();
    }
  };

  return (
    <div className="app">
      <button
        type="button"
        className="filters-toggle"
        onClick={() => setFiltersOpen((v) => !v)}
        aria-expanded={filtersOpen}
      >
        {filtersOpen ? 'Hide Filters' : 'Show Filters'}
      </button>

      <aside className={`sidebar ${filtersOpen ? 'is-open' : ''}`}>
        <div className="sidebar__section">
          <h2 className="sidebar__heading">News Reader</h2>
          <label className="sidebar__label" htmlFor="search">
            Search
          </label>
          <div className="sidebar__search-row">
            <input
              id="search"
              type="search"
              className="sidebar__search"
              placeholder="Search articles…"
              value={searchDraft}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
            <button type="button" className="sidebar__search-btn" onClick={commitSearch}>
              Search
            </button>
          </div>
        </div>

        <div className="sidebar__section">
          <h3 className="sidebar__label">Categories</h3>
          <ul className="category-list" role="list">
            {CATEGORIES.map((cat) => (
              <li key={cat}>
                <button
                  type="button"
                  className={`category-item ${!showFavorites && !search && category === cat ? 'is-active' : ''}`}
                  onClick={() => handleSelectCategory(cat)}
                  aria-pressed={!showFavorites && !search && category === cat}
                >
                  {cat}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="sidebar__spacer" />

        <button
          type="button"
          className={`favorites-toggle ${showFavorites ? 'is-active' : ''}`}
          onClick={() => setShowFavorites((v) => !v)}
          aria-pressed={showFavorites}
        >
          {showFavorites ? '← Back to News' : `★ Favorites (${favorites.length})`}
        </button>
      </aside>

      <main className="content">
        <HeadlinesList
          mode={showFavorites ? 'favorites' : 'live'}
          category={category}
          search={search}
          favorites={favorites}
          favoriteIds={favoriteIds}
          onToggleFavorite={handleToggleFavorite}
        />
      </main>
    </div>
  );
}
