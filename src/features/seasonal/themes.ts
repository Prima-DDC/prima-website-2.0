/**
 * Holiday dressings for the public site: falling pieces, a garland under the
 * header, an ornament on the logo and a matching tab icon.
 *
 * This module is pure data and plain functions, so the admin screen, the
 * public layout and the icon build script all read the same definitions.
 *
 * Adding a holiday means adding an entry here (and running
 * `node scripts/build-seasonal-icons.mjs` if it needs its own tab icon).
 */

export type ThemeKey = "new_year" | "eid" | "easter" | "ghana" | "christmas";

/** Shape of the pieces falling down the page. */
export type FallShape = "snow" | "confetti" | "petal" | "star";

/** Shape of the lights strung under the header. */
export type GarlandShape = "bulb" | "star" | "egg" | "lantern" | "flag";

export interface Occasion {
  name: string;
  /** First day of the dressing, as an ISO date for the given year. */
  start: (year: number) => string;
  /** How many days it runs, the first day included. */
  days: number;
  /** True when the date is a lunar estimate rather than a fixed calendar day. */
  estimated?: boolean;
}

export interface SeasonalTheme {
  key: ThemeKey;
  label: string;
  /** One line for the admin screen. */
  blurb: string;
  occasions: Occasion[];
  fall: { shape: FallShape; colours: string[]; count: number };
  garland: { shape: GarlandShape; colours: string[] };
}

/* --------------------------------------------------------------- dates */

/**
 * Easter Sunday (Gregorian), by the anonymous computus. Easter moves, so the
 * four-day holiday cannot be written down as a fixed date.
 */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

/** An ISO date (yyyy-mm-dd) from a UTC date. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Shifts an ISO date by whole days. */
export function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDay(d);
}

/** Ghana's Farmers' Day: the first Friday of December. */
export function farmersDay(year: number): string {
  const first = new Date(Date.UTC(year, 11, 1));
  const shift = (5 - first.getUTCDay() + 7) % 7;
  return isoDay(new Date(Date.UTC(year, 11, 1 + shift)));
}

/**
 * Eid al-Fitr and Eid al-Adha follow the lunar calendar and are confirmed by
 * sighting the moon, so these are the published estimates. A year that is off
 * by a day, or a year past the end of the table, is covered by forcing the
 * theme from the admin screen.
 */
export const EID_AL_FITR: Record<number, string> = {
  2026: "2026-03-20",
  2027: "2027-03-09",
  2028: "2028-02-26",
  2029: "2029-02-14",
  2030: "2030-02-04",
  2031: "2031-01-25",
  2032: "2032-01-14",
};

export const EID_AL_ADHA: Record<number, string> = {
  2026: "2026-05-27",
  2027: "2027-05-16",
  2028: "2028-05-05",
  2029: "2029-04-24",
  2030: "2030-04-13",
  2031: "2031-04-02",
  2032: "2032-03-22",
};

// A year with no entry simply has no automatic Eid dressing; the theme can
// still be switched on by hand. The far-future date keeps the window empty
// without needing a nullable start date everywhere.
const NEVER = "9999-01-01";

/* -------------------------------------------------------------- themes */

/**
 * In priority order: the first theme whose window covers today is the one
 * that shows. New Year outranks Christmas on 31 December, and a national day
 * in early December outranks it too.
 */
export const THEMES: SeasonalTheme[] = [
  {
    key: "new_year",
    label: "New Year",
    blurb: "Confetti and gold stars from 31 December to 2 January.",
    occasions: [
      { name: "New Year", start: (y) => `${y}-12-31`, days: 3 },
    ],
    fall: {
      shape: "confetti",
      colours: ["#e0a526", "#018f55", "#257de0", "#d12b2b"],
      count: 50,
    },
    garland: { shape: "star", colours: ["#e0a526", "#f6e27a", "#018f55", "#8fb8de"] },
  },
  {
    key: "eid",
    label: "Eid",
    blurb:
      "Lanterns and stars for Eid al-Fitr and Eid al-Adha, the day before and the day after included. Lunar dates are estimates.",
    occasions: [
      {
        name: "Eid al-Fitr",
        start: (y) => (EID_AL_FITR[y] ? shiftDays(EID_AL_FITR[y], -1) : NEVER),
        days: 3,
        estimated: true,
      },
      {
        name: "Eid al-Adha",
        start: (y) => (EID_AL_ADHA[y] ? shiftDays(EID_AL_ADHA[y], -1) : NEVER),
        days: 3,
        estimated: true,
      },
    ],
    fall: { shape: "star", colours: ["#e0a526", "#f6e27a", "#0e8f7a"], count: 34 },
    garland: { shape: "lantern", colours: ["#e0a526", "#0e8f7a", "#f6e27a"] },
  },
  {
    key: "easter",
    label: "Easter",
    blurb: "Petals and painted eggs from Good Friday to Easter Monday.",
    occasions: [
      {
        name: "Good Friday to Easter Monday",
        start: (y) => shiftDays(isoDay(easterSunday(y)), -2),
        days: 4,
      },
    ],
    fall: {
      shape: "petal",
      colours: ["#f0a0bd", "#f7d774", "#8fc7e8", "#9ed49a"],
      count: 40,
    },
    garland: { shape: "egg", colours: ["#f0a0bd", "#f7d774", "#8fc7e8", "#9ed49a"] },
  },
  {
    key: "ghana",
    label: "Ghana national days",
    blurb:
      "Flag bunting and black stars on Independence Day, Constitution Day, Workers' Day, Founders' Day, Kwame Nkrumah Memorial Day and Farmers' Day.",
    occasions: [
      { name: "Constitution Day", start: (y) => `${y}-01-07`, days: 1 },
      { name: "Independence Day", start: (y) => `${y}-03-05`, days: 3 },
      { name: "Workers' Day", start: (y) => `${y}-05-01`, days: 1 },
      { name: "Founders' Day", start: (y) => `${y}-08-04`, days: 1 },
      { name: "Kwame Nkrumah Memorial Day", start: (y) => `${y}-09-21`, days: 1 },
      { name: "Farmers' Day", start: farmersDay, days: 1 },
    ],
    fall: { shape: "star", colours: ["#ce1126", "#fcd116", "#006b3f", "#1a1a1a"], count: 30 },
    garland: { shape: "flag", colours: ["#ce1126", "#fcd116", "#006b3f"] },
  },
  {
    key: "christmas",
    label: "Christmas",
    blurb: "Snow, lights and a santa hat from 1 December to 6 January.",
    occasions: [
      { name: "Christmas and Boxing Day", start: (y) => `${y}-12-01`, days: 37 },
    ],
    fall: { shape: "snow", colours: ["#b4d2ee"], count: 55 },
    garland: { shape: "bulb", colours: ["#d12b2b", "#e0a526", "#018f55", "#8fb8de"] },
  },
];

export const THEME_KEYS = THEMES.map((t) => t.key);

export function themeByKey(key: string): SeasonalTheme | null {
  return THEMES.find((t) => t.key === key) ?? null;
}

/** The window an occasion covers in a given year, both ends included. */
export function occasionWindow(
  occasion: Occasion,
  year: number,
): { from: string; to: string } {
  const from = occasion.start(year);
  return { from, to: shiftDays(from, occasion.days - 1) };
}

/**
 * True when the day falls inside one of the theme's windows. Both this year
 * and last year are tried, because a window can run across new year.
 */
export function themeCoversDay(theme: SeasonalTheme, day: string): boolean {
  const year = Number(day.slice(0, 4));
  return theme.occasions.some((occasion) =>
    [year - 1, year].some((y) => {
      const { from, to } = occasionWindow(occasion, y);
      return day >= from && day <= to;
    }),
  );
}

/** The occasion covering the day, for wording such as "Independence Day". */
export function occasionOn(theme: SeasonalTheme, day: string): Occasion | null {
  const year = Number(day.slice(0, 4));
  for (const occasion of theme.occasions) {
    for (const y of [year - 1, year]) {
      const { from, to } = occasionWindow(occasion, y);
      if (day >= from && day <= to) return occasion;
    }
  }
  return null;
}

/** The next window for an occasion from the given day, for the admin list. */
export function nextWindow(
  occasion: Occasion,
  day: string,
): { from: string; to: string } | null {
  const year = Number(day.slice(0, 4));
  for (const y of [year - 1, year, year + 1, year + 2]) {
    const window = occasionWindow(occasion, y);
    if (window.from === NEVER) continue;
    if (window.to >= day) return window;
  }
  return null;
}
