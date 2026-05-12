/**
 * Search Engine
 * ─────────────
 * Relevance approach
 *   • Inverted index maps every token → Set of item array-indices.
 *   • Query is tokenised identically to items (same stop-words, lower-case, etc).
 *   • Scoring per candidate item:
 *       - 3 pts  if query token appears in suchtext (primary field)
 *       - 1 pt   if query token appears in fotografen (secondary field)
 *       - 0.5 pt bonus per prefix match (supports partial/autocomplete queries)
 *       - 10 pts exact bildnummer match
 *   • Results are sorted by score DESC; ties broken by datumISO per sortBy param.
 *   • When no query is given, all items pass the text filter (score = 0).
 *
 * Scaling approach (for millions of items)
 *   • Replace the in-process Map index with Elasticsearch / OpenSearch / Typesense.
 *   • Shard the index by date-range or agency for balanced load.
 *   • Cache hot queries in Redis (TTL 30 s); cache invalidation on new-item ingest.
 *   • For continuous ingestion (once/min) use an async queue consumer (SQS/Kafka)
 *     so the write path never blocks the read path.
 *
 * Incremental index update
 *   • addItemToIndex() is O(T) where T = number of tokens in the new item.
 *   • It appends to INDEX.items and merges token → idx into invertedIndex.
 *   • No full re-index needed; existing queries are unaffected during the update.
 */

import type {
  MediaItem,
  RawMediaItem,
  SearchParams,
  SearchResponse,
  SearchResultItem,
} from "../types";
import { generateDataset } from "../data/generate";
import { preprocessItem, parseDateToISO, tokenize } from "./preprocessor";
import { trackSearch } from "../metrics";

// ─── Singleton index ─────────────────────────────────────────────────────────

interface SearchIndex {
  items: MediaItem[];
  /** token → Set of item array indices */
  invertedIndex: Map<string, Set<number>>;
  /** fotografen (lower-case) → Set of item array indices */
  fotografenIndex: Map<string, Set<number>>;
  allFotografen: Set<string>;
  allRestrictions: Set<string>;
  initialized: boolean;
}

const INDEX: SearchIndex = {
  items: [],
  invertedIndex: new Map(),
  fotografenIndex: new Map(),
  allFotografen: new Set(),
  allRestrictions: new Set(),
  initialized: false,
};

// ─── Index construction ───────────────────────────────────────────────────────

function addTokenToIndex(token: string, idx: number) {
  let set = INDEX.invertedIndex.get(token);
  if (!set) {
    set = new Set();
    INDEX.invertedIndex.set(token, set);
  }
  set.add(idx);
}

function indexItem(item: MediaItem, idx: number) {
  for (const token of item.tokens) {
    addTokenToIndex(token, idx);
  }
  const normFoto = item.fotografen.toLowerCase();
  let fSet = INDEX.fotografenIndex.get(normFoto);
  if (!fSet) {
    fSet = new Set();
    INDEX.fotografenIndex.set(normFoto, fSet);
  }
  fSet.add(idx);
  INDEX.allFotografen.add(item.fotografen);
  for (const r of item.restrictions) INDEX.allRestrictions.add(r);
}

export function initIndex() {
  if (INDEX.initialized) return;
  const raw = generateDataset(10_000);
  for (const rawItem of raw) {
    const item = preprocessItem(rawItem);
    const idx = INDEX.items.length;
    INDEX.items.push(item);
    indexItem(item, idx);
  }
  INDEX.initialized = true;
  console.log(`[SearchEngine] Indexed ${INDEX.items.length} items`);
}

/** Incrementally add a single new item without rebuilding the full index. */
export function addItemToIndex(rawItem: RawMediaItem): MediaItem {
  initIndex();
  const item = preprocessItem(rawItem);
  const idx = INDEX.items.length;
  INDEX.items.push(item);
  indexItem(item, idx);
  return item;
}

// ─── Snippet builder ──────────────────────────────────────────────────────────

const SNIPPET_RADIUS = 65;

function buildSnippet(suchtext: string, queryTokens: string[]): string {
  if (!queryTokens.length) {
    return suchtext.length > 140 ? suchtext.slice(0, 140) + "…" : suchtext;
  }
  const lower = suchtext.toLowerCase();
  let bestIdx = -1;
  for (const qt of queryTokens) {
    const pos = lower.indexOf(qt);
    if (pos !== -1) { bestIdx = pos; break; }
  }
  if (bestIdx === -1) return suchtext.length > 140 ? suchtext.slice(0, 140) + "…" : suchtext;
  const start = Math.max(0, bestIdx - SNIPPET_RADIUS);
  const end   = Math.min(suchtext.length, bestIdx + SNIPPET_RADIUS);
  return (start > 0 ? "…" : "") + suchtext.slice(start, end) + (end < suchtext.length ? "…" : "");
}

// ─── Scoring ──────────────────────────────────────────────────────────────────
// Receives the pre-computed item index so we avoid O(n) indexOf calls.

function scoreItem(item: MediaItem, itemIdx: number, queryTokens: string[]): number {
  if (!queryTokens.length) return 0;
  let score = 0;
  const suchtextLower = item.suchtext.toLowerCase();
  const fotografenLower = item.fotografen.toLowerCase();

  for (const qt of queryTokens) {
    if (item.tokens.includes(qt)) {
      if (suchtextLower.includes(qt))   score += 3;
      else if (fotografenLower.includes(qt)) score += 1;
    }
    if (item.bildnummer === qt || item.bildnummer.includes(qt)) score += 10;
  }

  // Prefix bonus: check if any index token starts with any query token
  for (const qt of queryTokens) {
    if (qt.length < 3) continue; // skip very short prefixes to avoid noise
    const candidates = INDEX.invertedIndex;
    for (const [key, idxSet] of candidates) {
      if (key !== qt && key.startsWith(qt) && idxSet.has(itemIdx)) {
        score += 0.5;
        break; // one bonus per query token max
      }
    }
  }

  return score;
}

// ─── Candidate retrieval ─────────────────────────────────────────────────────

function getCandidateIndices(queryTokens: string[]): Set<number> {
  if (!queryTokens.length) {
    // All items are candidates when there's no text query
    return new Set(INDEX.items.map((_, i) => i));
  }

  const candidates = new Set<number>();

  for (const qt of queryTokens) {
    // Exact token index hit
    const exact = INDEX.invertedIndex.get(qt);
    if (exact) {
      for (const idx of exact) candidates.add(idx);
    }

    // Prefix scan — short prefixes are skipped for performance
    if (qt.length >= 3) {
      for (const [key, idxSet] of INDEX.invertedIndex) {
        if (key !== qt && key.startsWith(qt)) {
          for (const idx of idxSet) candidates.add(idx);
        }
      }
    }

    // Bildnummer substring match
    if (/^\d+$/.test(qt)) {
      for (let i = 0; i < INDEX.items.length; i++) {
        if (INDEX.items[i].bildnummer.includes(qt)) candidates.add(i);
      }
    }
  }

  return candidates;
}

// ─── Main search ─────────────────────────────────────────────────────────────

export function search(params: SearchParams): SearchResponse {
  const start = Date.now();
  initIndex();

  const {
    q = "",
    fotografen: fotografenFilter,
    dateFrom,
    dateTo,
    restrictions: rawRestrictions,
    sortBy = "datum_desc",
    page = 1,
    pageSize = 20,
  } = params;

  const restrictionFilter: string[] = Array.isArray(rawRestrictions)
    ? rawRestrictions
    : rawRestrictions
    ? rawRestrictions.split(",").map((r) => r.trim()).filter(Boolean)
    : [];

  const queryTokens = tokenize(q.trim());

  // 1. Retrieve candidates via index
  const candidateIndices = getCandidateIndices(queryTokens);

  // 2. Filter + score
  const dateFromISO = dateFrom ? (parseDateToISO(dateFrom) ?? dateFrom) : null;
  const dateToISO   = dateTo   ? (parseDateToISO(dateTo)   ?? dateTo)   : null;
  const fotografenNorm = fotografenFilter?.toLowerCase().trim() ?? null;

  interface Scored { idx: number; item: MediaItem; score: number }
  const scored: Scored[] = [];

  for (const idx of candidateIndices) {
    const item = INDEX.items[idx];

    // Credit filter — substring match so "teutopress" matches "IMAGO / teutopress"
    if (fotografenNorm && !item.fotografen.toLowerCase().includes(fotografenNorm)) continue;

    // Date range filter — ISO strings compare lexicographically
    if (dateFromISO && item.datumISO && item.datumISO < dateFromISO) continue;
    if (dateToISO   && item.datumISO && item.datumISO > dateToISO)   continue;

    // Restrictions — item must satisfy ALL selected restriction tokens
    if (restrictionFilter.length) {
      if (!restrictionFilter.every((rf) => item.restrictions.includes(rf))) continue;
    }

    scored.push({ idx, item, score: scoreItem(item, idx, queryTokens) });
  }

  // 3. Sort: by relevance score first, then by date
  scored.sort((a, b) => {
    if (queryTokens.length && a.score !== b.score) return b.score - a.score;
    const da = a.item.datumISO ?? "";
    const db = b.item.datumISO ?? "";
    return sortBy === "datum_asc" ? da.localeCompare(db) : db.localeCompare(da);
  });

  // 4. Paginate
  const total      = scored.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage   = Math.max(1, Math.min(page, totalPages));
  const offset     = (safePage - 1) * pageSize;
  const pageItems  = scored.slice(offset, offset + pageSize);

  const items: SearchResultItem[] = pageItems.map(({ item, score }) => ({
    id:           item.id,
    bildnummer:   item.bildnummer,
    fotografen:   item.fotografen,
    datumRaw:     item.datumRaw,
    datumISO:     item.datumISO,
    suchtext:     item.suchtext,
    restrictions: item.restrictions,
    hoehe:        item.hoehe,
    breite:       item.breite,
    score,
    snippet:      buildSnippet(item.suchtext, queryTokens),
  }));

  const queryTimeMs = Date.now() - start;
  if (q.trim()) trackSearch(q.trim(), queryTimeMs);

  return { items, page: safePage, pageSize, total, totalPages, queryTimeMs };
}

// ─── Accessors ────────────────────────────────────────────────────────────────

export function getAllFotografen(): string[] {
  initIndex();
  return Array.from(INDEX.allFotografen).sort();
}

export function getAllRestrictions(): string[] {
  initIndex();
  return Array.from(INDEX.allRestrictions).sort();
}

export function getIndexSize(): number {
  return INDEX.items.length;
}
