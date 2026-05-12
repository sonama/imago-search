# IMAGO Search

A lightweight media-search layer built with **Next.js 16 · TypeScript · Tailwind CSS**.

---

## Running locally

```bash
cd imago-search
npm install
npm run dev          # http://localhost:3000
```

The app self-bootstraps a 10 000-item dataset on the first request — no external database or data files required.

---

## High-level approach

The system is divided into four concerns:

| Layer | Location | Purpose |
|-------|----------|---------|
| Data generation | `lib/data/generate.ts` | Produces 10 k realistic `RawMediaItem` records at startup |
| Preprocessing | `lib/search/preprocessor.ts` | Tokenisation, date normalisation, restriction extraction |
| Search engine | `lib/search/engine.ts` | In-memory inverted index, scoring, filtering, pagination |
| API + UI | `app/api/search/`, `app/page.tsx` | REST endpoint + React search interface |

All state lives in a **Node.js module-level singleton** (`INDEX`). Next.js keeps the module cached between requests in the same process, so the index is built once and reused.

---

## Assumptions

1. **Language mix is expected.** `suchtext` is German/English mixed; stop-word lists cover both.
2. **"datum" dates before 1970 are valid.** `01.01.1900` is treated as a real date, not a missing-value sentinel.
3. **Restriction tokens follow the `WORDxWORD` pattern.** The regex `\b[A-Z]{2,}(?:x[A-Z]{2,}){1,}\b` captures all observed variants.
4. **The `bildnummer` field is unique.** Used as the item ID.
5. **10 k items is a comfortable in-memory upper bound** for this demo; the scaling section addresses millions.
6. **No authentication.** The `/api/ingest` and `/api/metrics` endpoints are open; in production they would require an API key.

---

## Design decisions

### Search & relevance

Query text is tokenised identically to the items (lower-case, strip punctuation, remove stop-words). Relevance scoring per candidate item:

| Signal | Points |
|--------|--------|
| Token match in `suchtext` (primary field) | +3 |
| Token match in `fotografen` (secondary field) | +1 |
| Prefix match on any index token (≥ 3-char prefix) | +0.5 |
| Substring / exact `bildnummer` match | +10 |

Items are sorted by score descending; ties break on `datumISO` per the `sortBy` parameter.

When no query is provided all items are candidates (score = 0) and only filters / sort apply.

### Inverted index

At startup the preprocessor builds a `Map<token, Set<itemIndex>>`. Candidate retrieval is:

1. **Exact token lookup** — O(1) map get.
2. **Prefix scan** — iterate map keys starting with the query token (only for tokens ≥ 3 chars).
3. **Bildnummer substring** — only triggered for all-digit query tokens.

The union of the three sets is the candidate pool; scoring and filtering run only over that pool, not all 10 k items.

### Preprocessing steps

| Step | What | Why | When |
|------|------|-----|------|
| Date normalisation | `DD.MM.YYYY` → `YYYY-MM-DD` | ISO strings sort lexicographically | Startup + ingest |
| Restriction extraction | Regex scan for `WORDxWORD` tokens | Enables O(1) filter without re-scanning suchtext | Startup + ingest |
| Tokenisation | Lower-case, strip punctuation, remove stop-words | Consistent matching regardless of case/language | Startup + ingest |
| Token deduplication | `Array.from(new Set(...))` | Reduces index size | Startup + ingest |

### Continuous ingestion

`POST /api/ingest` accepts a single `RawMediaItem` (or array) and calls `addItemToIndex()`, which:

1. Preprocesses the item in O(T) (T = token count).
2. Pushes it to `INDEX.items`.
3. Merges its tokens into `INDEX.invertedIndex` — no full re-index.

In production this endpoint would be called by a queue consumer (SQS/Kafka). Writes are synchronous in this demo but never block the query path because Next.js serves each request in its own async context.

---

## API

### `GET /api/search`

| Parameter | Type | Description |
|-----------|------|-------------|
| `q` | string | Free-text query |
| `fotografen` | string | Credit filter (substring match) |
| `dateFrom` | string | ISO date lower bound (`YYYY-MM-DD`) |
| `dateTo` | string | ISO date upper bound (`YYYY-MM-DD`) |
| `restrictions` | string (repeatable) | Must-have restriction token(s) |
| `sortBy` | `datum_asc` \| `datum_desc` | Sort order (default `datum_desc`) |
| `page` | number | 1-based page number |
| `pageSize` | number | Items per page (max 100, default 20) |

Response shape:
```json
{
  "items": [...],
  "page": 1,
  "pageSize": 20,
  "total": 342,
  "totalPages": 18,
  "queryTimeMs": 4
}
```

### `POST /api/search`

Returns available filter option lists:
```json
{ "fotografen": [...], "restrictions": [...] }
```

### `GET /api/metrics`

```json
{
  "totalSearches": 47,
  "avgResponseTimeMs": 3.2,
  "p95ResponseTimeMs": 8,
  "topKeywords": [{"keyword": "jackson", "count": 12}],
  "searchesPerMinute": 3,
  "indexSize": 10000
}
```

### `POST /api/ingest`

Accepts a `RawMediaItem` or array of them. Adds to the live index immediately.

---

## Limitations & what I would do next

| Limitation | Next step |
|------------|-----------|
| In-memory index is lost on process restart | Persist the raw dataset to SQLite / Postgres and rebuild on startup; alternatively use a standalone search engine (Typesense, Meilisearch) |
| Prefix scan iterates all index keys | Replace with a trie or sorted array + binary search for O(log V) prefix lookup |
| No fuzzy / typo matching | Add edit-distance (Levenshtein) for short queries or integrate a fuzzy-search library |
| No image thumbnails | Attach a CDN URL field; render `<img>` in `ResultCard` |
| Single-process state | Move to a shared external store (Redis) so multiple Next.js replicas share the same index |
| No authentication on ingest/metrics | Add `x-api-key` header check middleware |
| Test coverage | Add Jest unit tests for the preprocessor + engine, Playwright e2e for the UI |
