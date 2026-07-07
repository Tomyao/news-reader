# news-reader server

Express proxy that sits between the web app and [TheNewsApi](https://www.thenewsapi.com/). It
is the only part of the project that ever sees `THENEWSAPI_TOKEN` — the browser only ever talks
to this server.

## Setup

```bash
cp .env.example .env
# then edit .env and set THENEWSAPI_TOKEN
```

## Run

```bash
npm install
npm run dev    # nodemon, auto-restarts on change
# or
npm start       # plain node
```

Listens on `PORT` (default `5177`).

## Routes

### `GET /api/health`

Liveness check. Returns whether a token is configured, never the token itself.

```json
{ "status": "ok", "tokenConfigured": true }
```

### `GET /api/news/all`

Proxies `GET https://api.thenewsapi.com/v1/news/all`.

Query params accepted from the client:

| param        | notes                                                             |
| ------------ | ------------------------------------------------------------------ |
| `page`       | defaults to `1`                                                    |
| `search`     | if non-empty, sent as `search` and `categories` is omitted         |
| `categories` | only used when `search` is empty; falls back to `tech` if invalid  |

The server always forces `language=en` and `limit=3`, and injects `api_token` from the
environment. Errors are normalized:

- `429` → `{ "error": "Daily request limit reached. Please try again tomorrow." }`
- `401` / `403` → `{ "error": "TheNewsApi authentication failed. Check the server token." }`
- other non-2xx → `{ "error": "<message>" }`

The server logs the outgoing URL with the token masked (`api_token=***`) — the raw token is
never written to logs.
