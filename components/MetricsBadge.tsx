"use client";
import { useEffect, useState } from "react";
import type { MetricsSnapshot } from "@/lib/types";

interface MetricsData extends MetricsSnapshot {
  indexSize: number;
}

export default function MetricsBadge() {
  const [data, setData] = useState<MetricsData | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const load = () =>
      fetch("/api/metrics")
        .then((r) => r.json())
        .then(setData)
        .catch(() => {});
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!data) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-500 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" aria-hidden="true" />
        <span>{data.indexSize.toLocaleString()} items indexed</span>
        <span className="text-gray-300">·</span>
        <span>{data.totalSearches} searches</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Search metrics"
          className="absolute right-0 top-full mt-2 z-50 w-72 rounded-xl border border-gray-100 bg-white p-4 shadow-lg text-sm"
        >
          <h3 className="font-semibold text-gray-800 mb-3">Search Metrics</h3>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <dt className="text-gray-500">Total searches</dt>
            <dd className="text-right font-medium text-gray-800">{data.totalSearches}</dd>

            <dt className="text-gray-500">Avg response</dt>
            <dd className="text-right font-medium text-gray-800">{data.avgResponseTimeMs} ms</dd>

            <dt className="text-gray-500">p95 response</dt>
            <dd className="text-right font-medium text-gray-800">{data.p95ResponseTimeMs} ms</dd>

            <dt className="text-gray-500">Searches / min</dt>
            <dd className="text-right font-medium text-gray-800">{data.searchesPerMinute}</dd>

            <dt className="text-gray-500">Index size</dt>
            <dd className="text-right font-medium text-gray-800">{data.indexSize.toLocaleString()}</dd>
          </dl>

          {data.topKeywords.length > 0 && (
            <>
              <h4 className="mt-3 mb-2 font-medium text-gray-700 text-xs uppercase tracking-wide">
                Top keywords
              </h4>
              <ol className="space-y-1">
                {data.topKeywords.map((kw) => (
                  <li key={kw.keyword} className="flex items-center justify-between text-xs">
                    <span className="font-mono text-gray-600">{kw.keyword}</span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-600">
                      {kw.count}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
}
