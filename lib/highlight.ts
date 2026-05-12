/**
 * Splits text into alternating plain / highlighted segments for rendering.
 * Returns an array of { text, highlight } pairs.
 */
export function highlightMatches(
  text: string,
  query: string
): Array<{ text: string; highlight: boolean }> {
  if (!query.trim()) return [{ text, highlight: false }];

  const words = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .sort((a, b) => b.length - a.length); // longer matches first

  if (!words.length) return [{ text, highlight: false }];

  const pattern = new RegExp(`(${words.map(escapeRe).join("|")})`, "gi");
  const parts = text.split(pattern);

  return parts.map((part) => ({
    text: part,
    highlight: pattern.test(part),
  }));
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
