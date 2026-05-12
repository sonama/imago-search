/**
 * Generates a realistic dataset of 10 000+ media items.
 * Run once at build/startup; results are cached in-memory.
 *
 * Assumptions
 * ───────────
 * • Images span 1900-2024.
 * • Restrictions appear in ~15 % of items, encoded as XxX-delimited tokens
 *   directly inside suchtext (matching the supplied sample data pattern).
 * • fotografen follows the "IMAGO / <agency>" convention used by the seed data.
 */

import type { RawMediaItem } from "../types";

// ─── Reference data ───────────────────────────────────────────────────────────

const AGENCIES = [
  "IMAGO / United Archives International",
  "IMAGO / teutopress",
  "IMAGO / Sportfoto Rudolf",
  "IMAGO / ZUMA Wire",
  "IMAGO / Westend61",
  "IMAGO / Shotshop",
  "IMAGO / Panthermedia",
  "IMAGO / blickwinkel",
  "IMAGO / imagebroker",
  "IMAGO / Cavan Images",
  "IMAGO / agefotostock",
  "IMAGO / Photoshot",
  "IMAGO / The Photo Access",
  "IMAGO / Retofoto",
  "IMAGO / AFLO",
];

const SPORTS = [
  "FC Bayern München",
  "Borussia Dortmund",
  "Manchester United",
  "Real Madrid",
  "FC Barcelona",
  "Liverpool FC",
  "Juventus FC",
  "Paris Saint-Germain",
  "AC Milan",
  "Chelsea FC",
  "Arsenal FC",
  "Manchester City",
  "Atletico Madrid",
  "Inter Milan",
  "Ajax Amsterdam",
];

const SPORT_PLAYERS = [
  "Franz Beckenbauer",
  "Pelé",
  "Diego Maradona",
  "Ronaldo",
  "Zinedine Zidane",
  "Gerd Müller",
  "Johan Cruyff",
  "Marco van Basten",
  "Ronaldinho",
  "Lionel Messi",
  "Cristiano Ronaldo",
  "Thierry Henry",
  "Lothar Matthäus",
  "Oliver Kahn",
  "Michael Ballack",
];

const CELEBRITIES = [
  "Michael Jackson",
  "Madonna",
  "Elvis Presley",
  "The Beatles",
  "Rolling Stones",
  "David Bowie",
  "Whitney Houston",
  "Prince",
  "Freddie Mercury",
  "Bruce Springsteen",
  "Tina Turner",
  "Elton John",
  "Sting",
  "Bob Dylan",
  "Aretha Franklin",
];

const POLITICS = [
  "Helmut Kohl",
  "Angela Merkel",
  "Gerhard Schröder",
  "Willy Brandt",
  "Konrad Adenauer",
  "John F. Kennedy",
  "Ronald Reagan",
  "Margaret Thatcher",
  "François Mitterrand",
  "Jacques Chirac",
  "Tony Blair",
  "George Bush",
  "Bill Clinton",
  "Barack Obama",
  "Mikhail Gorbachev",
];

const LOCATIONS = [
  "Berlin",
  "München",
  "Hamburg",
  "Frankfurt",
  "Köln",
  "London",
  "Paris",
  "New York",
  "Tokyo",
  "Madrid",
  "Rome",
  "Amsterdam",
  "Vienna",
  "Zurich",
  "Moscow",
];

const CATEGORIES = [
  "Sport",
  "Fußball",
  "Politik",
  "Musik",
  "Film",
  "Kultur",
  "Natur",
  "Architektur",
  "Menschen",
  "Wirtschaft",
  "Wissenschaft",
  "Reise",
  "Mode",
  "Tiere",
  "Technik",
];

const RESTRICTIONS = [
  "PUBLICATIONxINxGERxSUIxAUTxONLY",
  "PUBLICATIONxINxGERxONLY",
  "PUBLICATIONxINxUSAxONLY",
  "PUBLICATIONxINxUKxONLY",
  "PUBLICATIONxINxFRAxONLY",
  "NOxUSExGERMANY",
  "EDITORIALxUSExONLY",
  "PUBLICATIONxINxEURxONLY",
  "NOxSALExNOxARCHIVE",
];

const SEED_ITEMS: RawMediaItem[] = [
  {
    suchtext:
      "J.Morris, Manchester Utd inside right 7th January 1948 UnitedArchives00421716 PUBLICATIONxINxGERxSUIxAUTxONLY",
    bildnummer: "0059987730",
    fotografen: "IMAGO / United Archives International",
    datum: "01.01.1900",
    hoehe: "2460",
    breite: "3643",
  },
  {
    suchtext:
      "Michael Jackson 11 95 her Mann Musik Gesang Pop USA Hemd leger Studio hoch ganz stehend Bühne",
    bildnummer: "0056821849",
    fotografen: "IMAGO / teutopress",
    datum: "01.11.1995",
    hoehe: "948",
    breite: "1440",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(startYear = 1900, endYear = 2024): string {
  const year = randInt(startYear, endYear);
  const month = randInt(1, 12);
  const day = randInt(1, 28);
  return `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}`;
}

function generateSuchtext(
  category: string,
  subject: string,
  location: string,
  year: number,
  restriction: string | null
): string {
  const keywords = pickN(
    [
      category,
      subject,
      location,
      String(year),
      pick(["hoch", "quer", "ganz", "Detail", "Nahaufnahme"]),
      pick(["Farbe", "sw", "bunt"]),
      pick(["stehend", "sitzend", "laufend", "springend"]),
    ],
    randInt(4, 7)
  );
  if (restriction) keywords.push(restriction);
  return keywords.join(" ");
}

// ─── Main generator ──────────────────────────────────────────────────────────

let cachedDataset: RawMediaItem[] | null = null;

export function generateDataset(size = 10_000): RawMediaItem[] {
  if (cachedDataset) return cachedDataset;

  // Deterministic-ish seed for reproducibility
  const items: RawMediaItem[] = [...SEED_ITEMS];

  // Mix subject pools
  const allSubjects = [
    ...SPORTS.map((s) => ({ subject: s, category: "Fußball" })),
    ...SPORT_PLAYERS.map((s) => ({ subject: s, category: "Sport" })),
    ...CELEBRITIES.map((s) => ({ subject: s, category: "Musik" })),
    ...POLITICS.map((s) => ({ subject: s, category: "Politik" })),
  ];

  for (let i = items.length; i < size; i++) {
    const subjectEntry = pick(allSubjects);
    const location = pick(LOCATIONS);
    const dateStr = randomDate();
    const year = parseInt(dateStr.split(".")[2]);
    const hasRestriction = Math.random() < 0.15;
    const restriction = hasRestriction ? pick(RESTRICTIONS) : null;

    const hoehe = randInt(600, 4000);
    const breite = randInt(800, 6000);

    items.push({
      suchtext: generateSuchtext(
        subjectEntry.category,
        subjectEntry.subject,
        location,
        year,
        restriction
      ),
      bildnummer: String(10_000_000 + i).padStart(10, "0"),
      fotografen: pick(AGENCIES),
      datum: dateStr,
      hoehe: String(hoehe),
      breite: String(breite),
    });
  }

  cachedDataset = items;
  return items;
}
