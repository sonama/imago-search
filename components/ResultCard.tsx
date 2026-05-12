"use client";
import { highlightMatches } from "@/lib/highlight";
import type { SearchResultItem } from "@/lib/types";

interface Props {
  item: SearchResultItem;
  query: string;
}

function formatDate(iso: string | null, raw: string): string {
  if (!iso) return raw;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return raw;
  }
}

function Highlight({ text, query }: { text: string; query: string }) {
  const parts = highlightMatches(text, query);
  return (
    <>
      {parts.map((p, i) =>
        p.highlight ? (
          <mark key={i} className="bg-yellow-100 text-yellow-900 rounded px-0.5">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  );
}

export default function ResultCard({ item, query }: Props) {
  const aspectRatio =
    item.hoehe && item.breite
      ? `${item.breite} × ${item.hoehe} px`
      : null;

  return (
    <article
      className="
        group relative rounded-xl border border-gray-100 bg-white p-4
        shadow-sm hover:shadow-md hover:border-indigo-200
        transition-all duration-150
        focus-within:ring-2 focus-within:ring-indigo-500
      "
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-xs text-indigo-600 font-semibold tracking-tight truncate">
            #{item.bildnummer}
          </p>
          <p className="mt-0.5 text-sm font-medium text-gray-800 truncate">
            <Highlight text={item.fotografen} query={query} />
          </p>
        </div>
        <time
          dateTime={item.datumISO ?? undefined}
          className="shrink-0 text-xs text-gray-400 mt-0.5"
        >
          {formatDate(item.datumISO, item.datumRaw)}
        </time>
      </div>

      {/* Snippet */}
      <p className="mt-2 text-sm text-gray-600 leading-relaxed line-clamp-3">
        <Highlight text={item.snippet} query={query} />
      </p>

      {/* Footer: restrictions + dimensions */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {item.restrictions.map((r) => (
          <span
            key={r}
            className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-mono text-amber-700"
            title={r}
          >
            {r.length > 22 ? r.slice(0, 20) + "…" : r}
          </span>
        ))}
        {aspectRatio && (
          <span className="ml-auto text-xs text-gray-400">{aspectRatio}</span>
        )}
      </div>
    </article>
  );
}
