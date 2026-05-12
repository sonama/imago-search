/**
 * Preprocessing pipeline
 * ──────────────────────
 * What we preprocess
 *   1. Date normalisation  – "DD.MM.YYYY" → ISO "YYYY-MM-DD" for range queries.
 *   2. Restriction extraction – regex scan for XxX-delimited tokens inside
 *      suchtext (e.g. "PUBLICATIONxINxGERxSUIxAUTxONLY") and stored as a
 *      separate array for O(1) filter look-ups.
 *   3. Tokenisation – lower-case, strip punctuation, split on whitespace,
 *      remove stop-words, deduplicate. Result stored in item.tokens and used
 *      to build the inverted index at startup.
 *
 * Why it helps
 *   • Normalised dates allow simple string comparison for range queries.
 *   • Extracted restrictions avoid re-scanning suchtext on every query.
 *   • A pre-built token set means the search path is pure array look-up rather
 *     than regex scanning, keeping query latency low even at 10 k+ items.
 *
 * Where it happens
 *   Build-time (server singleton, first request) for the seed dataset.
 *   Runtime for newly ingested items (incremental index update, see engine.ts).
 */

import type { RawMediaItem, MediaItem } from "../types";

// ─── Stop words (German + English) ───────────────────────────────────────────

const STOP_WORDS = new Set([
  // German
  "der",
  "die",
  "das",
  "ein",
  "eine",
  "und",
  "oder",
  "aber",
  "ist",
  "hat",
  "haben",
  "mit",
  "von",
  "bei",
  "an",
  "im",
  "in",
  "aus",
  "auf",
  "zu",
  "ihr",
  "er",
  "sie",
  "es",
  "wir",
  "her",
  "hoch",
  "ganz",
  "sw",
  // English
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "is",
  "has",
  "have",
  "with",
  "of",
  "at",
  "in",
  "on",
  "by",
  "for",
  "to",
  "from",
  "as",
  "into",
]);

// ─── Restriction token pattern ────────────────────────────────────────────────
// Matches tokens that consist of two or more uppercase words joined by "x"
// e.g. "PUBLICATIONxINxGERxSUIxAUTxONLY"

const RESTRICTION_RE = /\b[A-Z]{2,}(?:x[A-Z]{2,}){1,}\b/g;

// ─── Date parsing ─────────────────────────────────────────────────────────────

export function parseDateToISO(raw: string): string | null {
  // Supports "DD.MM.YYYY", "D.M.YYYY", "YYYY-MM-DD"
  if (!raw) return null;

  // Already ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  // DD.MM.YYYY
  const dmy = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return null;
}

// ─── Tokenisation ─────────────────────────────────────────────────────────────

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-zäöüß0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

// ─── Restriction extraction ───────────────────────────────────────────────────

export function extractRestrictions(suchtext: string): string[] {
  return Array.from(new Set(suchtext.match(RESTRICTION_RE) ?? []));
}

// ─── Full item preprocessor ───────────────────────────────────────────────────

export function preprocessItem(raw: RawMediaItem): MediaItem {
  const restrictions = extractRestrictions(raw.suchtext);

  // Combined token bag: suchtext (weight × 2 by duplicating) + fotografen
  const suchtextTokens = tokenize(raw.suchtext);
  const fotografenTokens = tokenize(raw.fotografen);
  const bildnummerTokens = [raw.bildnummer]; // exact match only

  const tokens = Array.from(
    new Set([
      ...suchtextTokens,
      ...fotografenTokens,
      ...bildnummerTokens,
    ])
  );

  return {
    id: raw.bildnummer,
    suchtext: raw.suchtext,
    bildnummer: raw.bildnummer,
    fotografen: raw.fotografen,
    datumRaw: raw.datum,
    datumISO: parseDateToISO(raw.datum),
    hoehe: parseInt(raw.hoehe, 10) || 0,
    breite: parseInt(raw.breite, 10) || 0,
    restrictions,
    tokens,
  };
}
