"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import SearchInput from "@/components/SearchInput";
import Filters, { FilterState } from "@/components/Filters";
import ResultCard from "@/components/ResultCard";
import Pagination from "@/components/Pagination";
import MetricsBadge from "@/components/MetricsBadge";
import type { SearchResponse } from "@/lib/types";

const DEFAULT_FILTERS: FilterState = {
  fotografen: "",
  dateFrom: "",
  dateTo: "",
  restrictions: [],
  sortBy: "datum_desc",
};

const DEBOUNCE_MS = 350;

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fotografenOptions, setFotografenOptions] = useState<string[]>([]);
  const [restrictionOptions, setRestrictionOptions] = useState<string[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/search", { method: "POST" })
      .then((r) => r.json())
      .then((data) => {
        setFotografenOptions(data.fotografen ?? []);
        setRestrictionOptions(data.restrictions ?? []);
      })
      .catch(() => {});
  }, []);

  const doSearch = useCallback(
    (q: string, f: FilterState, p: number) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (f.fotografen) params.set("fotografen", f.fotografen);
      if (f.dateFrom) params.set("dateFrom", f.dateFrom);
      if (f.dateTo) params.set("dateTo", f.dateTo);
      for (const r of f.restrictions) params.append("restrictions", r);
      params.set("sortBy", f.sortBy);
      params.set("page", String(p));
      params.set("pageSize", "20");
      setLoading(true);
      setError(null);
      fetch(`/api/search?${params}`, { signal: controller.signal })
        .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then((data: SearchResponse) => { setResult(data); setLoading(false); })
        .catch((err) => {
          if (err.name === "AbortError") return;
          setError("Search failed. Please try again.");
          setLoading(false);
        });
    },
    []
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(
      () => doSearch(query, filters, page),
      query ? DEBOUNCE_MS : 0
    );
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filters, page]);

  function handleQueryChange(v: string) { setQuery(v); setPage(1); }
  function handleFiltersChange(f: FilterState) { setFilters(f); setPage(1); }

  const noResults = !loading && !error && result?.total === 0;
  const hasResults = !loading && !error && result && result.total > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/90 backdrop-blur-sm shadow-sm">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xl font-bold tracking-tight text-gray-900">
              <span className="text-indigo-600">IMAGO</span> Search
            </span>
            <span className="hidden sm:inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-600">
              Media Library
            </span>
          </div>
          <MetricsBadge />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        <SearchInput value={query} onChange={handleQueryChange} loading={loading} />

        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <Filters
            filters={filters}
            onChange={handleFiltersChange}
            fotografenOptions={fotografenOptions}
            restrictionOptions={restrictionOptions}
          />
        </div>

        {result && !loading && (
          <p className="text-sm text-gray-500" aria-live="polite" aria-atomic="true">
            {result.total === 0 ? "No results" : (
              <>
                <span className="font-medium text-gray-700">{result.total.toLocaleString()}</span>
                {" "}result{result.total !== 1 ? "s" : ""}
                {query && (<> for <span className="font-medium text-gray-700">&ldquo;{query}&rdquo;</span></>)}
                <span className="ml-2 text-gray-400 text-xs">({result.queryTimeMs} ms)</span>
              </>
            )}
          </p>
        )}

        {loading && !result && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading results">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 rounded-xl bg-gray-100 animate-pulse" aria-hidden="true" />
            ))}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {noResults && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <svg className="h-16 w-16 text-gray-200 mb-4" fill="none" viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="20" cy="20" r="14" stroke="currentColor" strokeWidth="3" />
              <path d="M30 30l10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              <path d="M14 20h12M20 14v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <p className="text-gray-500 font-medium">No results found</p>
            <p className="text-gray-400 text-sm mt-1">Try adjusting your search or filters.</p>
          </div>
        )}

        {hasResults && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={"Results page " + page}>
              {result.items.map((item) => (
                <ResultCard key={item.id} item={item} query={query} />
              ))}
            </div>
            <Pagination
              page={result.page}
              totalPages={result.totalPages}
              total={result.total}
              pageSize={result.pageSize}
              onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            />
          </>
        )}
      </main>
    </div>
  );
}
