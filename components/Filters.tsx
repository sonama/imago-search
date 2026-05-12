"use client";
import { XMarkIcon } from "@heroicons/react/24/outline";

export interface FilterState {
  fotografen: string;
  dateFrom: string;
  dateTo: string;
  restrictions: string[];
  sortBy: "datum_asc" | "datum_desc";
}

interface Props {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  fotografenOptions: string[];
  restrictionOptions: string[];
}

export default function Filters({
  filters,
  onChange,
  fotografenOptions,
  restrictionOptions,
}: Props) {
  function set<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    onChange({ ...filters, [key]: value });
  }

  function toggleRestriction(r: string) {
    const next = filters.restrictions.includes(r)
      ? filters.restrictions.filter((x) => x !== r)
      : [...filters.restrictions, r];
    set("restrictions", next);
  }

  const hasActiveFilters =
    filters.fotografen ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.restrictions.length > 0;

  function resetAll() {
    onChange({
      fotografen: "",
      dateFrom: "",
      dateTo: "",
      restrictions: [],
      sortBy: filters.sortBy,
    });
  }

  return (
    <div className="space-y-4">
      {/* ── Row 1: credit + dates + sort ── */}
      <div className="flex flex-wrap gap-3 items-end">
        {/* Credit / fotografen */}
        <div className="flex flex-col gap-1 min-w-[200px] flex-1">
          <label htmlFor="filter-credit" className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Credit
          </label>
          <select
            id="filter-credit"
            value={filters.fotografen}
            onChange={(e) => set("fotografen", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All credits</option>
            {fotografenOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        {/* Date from */}
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-date-from" className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Date from
          </label>
          <input
            id="filter-date-from"
            type="date"
            value={filters.dateFrom}
            onChange={(e) => set("dateFrom", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Date to */}
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-date-to" className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Date to
          </label>
          <input
            id="filter-date-to"
            type="date"
            value={filters.dateTo}
            onChange={(e) => set("dateTo", e.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Sort toggle */}
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-sort" className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Sort
          </label>
          <select
            id="filter-sort"
            value={filters.sortBy}
            onChange={(e) =>
              set("sortBy", e.target.value as FilterState["sortBy"])
            }
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="datum_desc">Date ↓ newest first</option>
            <option value="datum_asc">Date ↑ oldest first</option>
          </select>
        </div>

        {/* Clear all */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAll}
            className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-500 shadow-sm hover:bg-gray-50 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 self-end"
          >
            <XMarkIcon className="h-4 w-4" />
            Clear filters
          </button>
        )}
      </div>

      {/* ── Row 2: Restriction chips ── */}
      {restrictionOptions.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-gray-500 uppercase tracking-wide">
            Restrictions
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Restriction filters">
            {restrictionOptions.map((r) => {
              const active = filters.restrictions.includes(r);
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => toggleRestriction(r)}
                  aria-pressed={active}
                  className={`
                    rounded-full border px-3 py-1 text-xs font-mono transition
                    focus:outline-none focus:ring-2 focus:ring-indigo-500
                    ${
                      active
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 bg-white text-gray-500 hover:border-gray-400 hover:text-gray-700"
                    }
                  `}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
