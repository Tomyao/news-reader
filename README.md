# news-reader

A Flipboard-like, single-article news reader. React + Vite + TypeScript on the
frontend, backed by [TheNewsApi](https://www.thenewsapi.com/)'s `/v1/news/all`
endpoint through a proxy that keeps the API token out of the browser.

## Features

- **Categories**: tech (default), general, science, sports, business, health,
  entertainment, politics, food, travel. Desktop pages through them 5 at a
  time (Back / More); mobile shows all 10 at once in a two-column grid.
- **Search**: commits on Enter or the Search button (not per keystroke), and
  is mutually exclusive with category browsing.
- **Recency**: results are limited to the last 7 days and sorted newest-first,
  so keyword search can't surface years-old articles just because they rank
  well on relevance.
- **Pagination**: one large featured card at a time, with a circular pager
  (`«` first, `‹` prev, numbered dots, `›` next). Pages are cached in memory
  and the next/previous page is prefetched as you approach the edge of the
  current one, so navigation never flashes stale content.
- **Favorites**: saved to `localStorage`; the sidebar's Favorites view pages
  through them locally (no network) and shows how many pages there are.
- **Mobile**: collapsible filters panel, two-column category grid, and swipe
  left/right on the featured card to move between articles.
- **Errors**: 429 and 401/403 from TheNewsApi are shown as clear messages
  instead of raw API errors.

## Project structure

```
news-reader/
├── server/     Express proxy for local dev (THENEWSAPI_TOKEN lives here)
├── web/        React + Vite + TypeScript frontend, plus api/ for Vercel
└── package.json  root scripts that run both together
```

In local dev, the frontend talks to the Express proxy in `server/`. In
production on Vercel, it talks to the serverless functions in `web/api/`
instead - same routes, same behavior, no separate server process. See
[web/README.md](web/README.md) for deployment details and
[server/README.md](server/README.md) for the proxy's routes.

## Running locally

```bash
npm install
npm run server:install
cp server/.env.example server/.env   # then set THENEWSAPI_TOKEN
npm run dev
```

- Web app: http://localhost:5176
- Proxy: http://localhost:5177 (Vite proxies `/api/*` to it in dev)

Get a token at https://www.thenewsapi.com/. Never commit a real token -
`.env` is gitignored, only `.env.example` is tracked.

### Root scripts

| Script                  | Does                                             |
| ------------------------ | ------------------------------------------------- |
| `npm run server:install`| Installs the `server` workspace's dependencies    |
| `npm run server:dev`    | Runs the Express proxy alone (nodemon)            |
| `npm run web:dev`       | Runs the Vite dev server alone                    |
| `npm run dev`           | Runs both together (`concurrently`)               |

## Deploying

See [web/README.md](web/README.md) - deploy on Vercel with Root Directory set
to `web` and `THENEWSAPI_TOKEN` set as an environment variable.

## Tech stack

React, Vite, TypeScript, Express, plain CSS. Minimal dependencies throughout.
