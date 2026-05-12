/**
 * In-memory metrics store.
 * For production: persist to Redis or a time-series DB (InfluxDB, Prometheus).
 */

interface MetricsStore {
  totalSearches: number;
  responseTimes: number[];
  keywordCounts: Map<string, number>;
  recentSearchTimestamps: number[];
}

// Server-side singleton (Next.js module cache)
const store: MetricsStore = {
  totalSearches: 0,
  responseTimes: [],
  keywordCounts: new Map(),
  recentSearchTimestamps: [],
};

/** Called by the search engine after each query. */
export function trackSearch(query: string, responseTimeMs: number) {
  store.totalSearches++;
  store.responseTimes.push(responseTimeMs);

  // Keep last 1000 response times for percentile calculation
  if (store.responseTimes.length > 1000) {
    store.responseTimes.shift();
  }

  // Track individual keywords (split query into words)
  const words = query
    .toLowerCase()
    .replace(/[^a-zäöüß0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);

  for (const word of words) {
    store.keywordCounts.set(word, (store.keywordCounts.get(word) ?? 0) + 1);
  }

  // Searches-per-minute window (last 60 s)
  const now = Date.now();
  store.recentSearchTimestamps.push(now);
  // Clean up timestamps older than 60 s
  const cutoff = now - 60_000;
  while (
    store.recentSearchTimestamps.length &&
    store.recentSearchTimestamps[0] < cutoff
  ) {
    store.recentSearchTimestamps.shift();
  }
}

function percentile(sortedArr: number[], p: number): number {
  if (!sortedArr.length) return 0;
  const idx = Math.min(
    Math.floor((p / 100) * sortedArr.length),
    sortedArr.length - 1
  );
  return sortedArr[idx];
}

export function getMetrics() {
  const sorted = [...store.responseTimes].sort((a, b) => a - b);
  const avg =
    sorted.length ? sorted.reduce((s, v) => s + v, 0) / sorted.length : 0;

  const topKeywords = Array.from(store.keywordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([keyword, count]) => ({ keyword, count }));

  return {
    totalSearches: store.totalSearches,
    avgResponseTimeMs: Math.round(avg * 10) / 10,
    p95ResponseTimeMs: percentile(sorted, 95),
    topKeywords,
    searchesPerMinute: store.recentSearchTimestamps.length,
  };
}
