"use client";
import { useRef } from "react";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";

interface Props {
  value: string;
  onChange: (v: string) => void;
  loading?: boolean;
}

export default function SearchInput({ value, onChange, loading }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative w-full">
      <label htmlFor="search-input" className="sr-only">
        Search media library
      </label>
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
        {loading ? (
          <svg
            className="h-5 w-5 animate-spin text-indigo-500"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8z"
            />
          </svg>
        ) : (
          <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" aria-hidden="true" />
        )}
      </div>

      <input
        ref={inputRef}
        id="search-input"
        type="search"
        autoComplete="off"
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search by subject, photographer, image number…"
        className="
          block w-full rounded-xl border border-gray-200 bg-white py-3 pl-12 pr-12
          text-gray-900 placeholder-gray-400
          shadow-sm ring-1 ring-transparent
          focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500
          transition
        "
      />

      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-400 hover:text-gray-600 focus:outline-none"
          aria-label="Clear search"
        >
          <XMarkIcon className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
