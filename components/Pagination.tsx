"use client";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";

interface Props {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onChange: (p: number) => void;
}

export default function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onChange,
}: Props) {
  if (totalPages <= 1) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  // Build page window: always show first, last, current ± 1
  const pages = new Set<number>();
  pages.add(1);
  pages.add(totalPages);
  for (let p = Math.max(1, page - 1); p <= Math.min(totalPages, page + 1); p++) {
    pages.add(p);
  }
  const sortedPages = Array.from(pages).sort((a, b) => a - b);

  // Insert ellipsis markers
  const items: (number | "…")[] = [];
  let prev = 0;
  for (const p of sortedPages) {
    if (p - prev > 1) items.push("…");
    items.push(p);
    prev = p;
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-4 pt-4"
    >
      {/* Summary */}
      <p className="text-sm text-gray-500">
        Showing <span className="font-medium text-gray-700">{from}–{to}</span> of{" "}
        <span className="font-medium text-gray-700">{total.toLocaleString()}</span> results
      </p>

      {/* Page buttons */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
          className="
            flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200
            text-gray-500 hover:bg-gray-50 disabled:opacity-30
            focus:outline-none focus:ring-2 focus:ring-indigo-500
          "
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>

        {items.map((item, i) =>
          item === "…" ? (
            <span key={`ellipsis-${i}`} className="px-1 text-gray-400">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              aria-current={item === page ? "page" : undefined}
              className={`
                flex h-8 w-8 items-center justify-center rounded-lg border text-sm
                focus:outline-none focus:ring-2 focus:ring-indigo-500 transition
                ${
                  item === page
                    ? "border-indigo-500 bg-indigo-500 text-white font-medium"
                    : "border-gray-200 text-gray-700 hover:bg-gray-50"
                }
              `}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page === totalPages}
          aria-label="Next page"
          className="
            flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200
            text-gray-500 hover:bg-gray-50 disabled:opacity-30
            focus:outline-none focus:ring-2 focus:ring-indigo-500
          "
        >
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
