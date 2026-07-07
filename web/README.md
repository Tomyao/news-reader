# news-reader web

React + Vite + TypeScript frontend. In local dev it talks to the Express proxy in
`../server` (see the root README's `npm run dev`). In production on Vercel it talks to
the serverless functions in `web/api/` instead - same routes (`/api/health`,
`/api/news/all`), same behavior, no separate server process needed.

## Deploying to Vercel

1. Push this repo to GitHub (or GitLab/Bitbucket).
2. In the Vercel dashboard, import the repo and set **Root Directory** to `web`.
   Vercel auto-detects the Vite framework and the `api/` serverless functions -
   no `vercel.json` required.
3. Add an environment variable in the Vercel project settings: `THENEWSAPI_TOKEN`
   (same value as `server/.env` / `web/.env` locally). Never commit the real token.
4. Deploy. The static site and the `/api/*` functions are served from the same
   domain, so the frontend's relative `fetch('/api/news/all')` calls just work -
   no CORS configuration needed.

### Testing the functions locally

```bash
npm install -g vercel   # one-time
cp .env.example .env    # then set THENEWSAPI_TOKEN
vercel dev
```

`vercel dev` runs the Vite dev server and the `api/` functions together on one
port, using `.env` for `THENEWSAPI_TOKEN`.

### How `web/api/` is organized

- `api/health.js` - liveness check, mirrors `server/server.js`'s `/api/health`.
- `api/news/all.js` - proxies TheNewsApi, mirrors `server/server.js`'s
  `/api/news/all` (recency window, category/search rule, error normalization).
- `api/_lib/newsProxy.js` - shared constants/helpers for the functions above.
  The leading underscore tells Vercel not to treat it as a route.

These duplicate (rather than import) the logic in `server/server.js` because
the two run in different module systems - Vercel functions are ES modules,
the local dev proxy is CommonJS/Express - but they implement the same contract.
If you change one, change the other.
