// ─── Core domain types ────────────────────────────────────────────────────────

/** Raw item as it arrives from the data source */
export interface RawMediaItem {
  suchtext: string;
  bildnummer: string;
  fotografen: string;
  datum: string; // "DD.MM.YYYY"
  hoehe: string;
  breite: string;
}

/** Fully preprocessed, indexed item */
export interface MediaItem {
  id: string; // bildnummer
  suchtext: string;
  bildnummer: string;
  fotografen: string;
  /** Original datum string (DD.MM.YYYY) */
  datumRaw: string;
  /** ISO 8601 date string for sorting / range queries */
  datumISO: string | null;
  hoehe: number;
  breite: number;
  /** Restriction tokens extracted from suchtext, e.g. ["PUBLICATIONxINxGERxSUIxAUTxONLY"] */
  restrictions: string[];
  /** Lower-cased tokens for inverted-index */
  tokens: string[];
}

// ─── Search API ───────────────────────────────────────────────────────────────

export interface SearchParams {
  q?: string;
  fotografen?: string; // credit filter
  dateFrom?: string; // ISO date  "YYYY-MM-DD"
  dateTo?: string;
  restrictions?: string | string[]; // comma-separated or array
  sortBy?: "datum_asc" | "datum_desc";
  page?: number;
  pageSize?: number;
}

export interface SearchResultItem {
  id: string;
  bildnummer: string;
  fotografen: string;
  datumRaw: string;
  datumISO: string | null;
  suchtext: string;
  restrictions: string[];
  hoehe: number;
  breite: number;
  /** Relevance score (higher = more relevant) */
  score: number;
  /** Highlighted snippet of suchtext */
  snippet: string;
}

export interface SearchResponse {
  items: SearchResultItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  queryTimeMs: number;
}

// ─── Metrics ─────────────────────────────────────────────────────────────────

export interface MetricsSnapshot {
  totalSearches: number;
  avgResponseTimeMs: number;
  p95ResponseTimeMs: number;
  topKeywords: Array<{ keyword: string; count: number }>;
  searchesPerMinute: number;
}
