import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import {
  THEMES,
  THEME_KEYS,
  themeByKey,
  themeCoversDay,
  type SeasonalTheme,
  type ThemeKey,
} from "./themes";

export type SeasonalMode = "auto" | "off" | "forced";

export interface SeasonalSettings {
  /** auto: follow the calendar. off: plain site. forced: always one theme. */
  mode: SeasonalMode;
  /** Which theme to show while the mode is "forced". */
  forced: ThemeKey;
  /** Themes an admin has switched off; the rest run on their own dates. */
  disabled: ThemeKey[];
}

export const SEASONAL_KEY = "seasonal";

export const DEFAULT_SEASONAL: SeasonalSettings = {
  mode: "auto",
  forced: "christmas",
  disabled: [],
};

/** Reads whatever is stored, filling in anything missing or unrecognised. */
export function parseSeasonalSettings(value: unknown): SeasonalSettings {
  const raw = (value ?? {}) as Partial<SeasonalSettings>;
  const mode: SeasonalMode =
    raw.mode === "off" || raw.mode === "forced" ? raw.mode : "auto";
  const forced = themeByKey(String(raw.forced)) ? (raw.forced as ThemeKey) : "christmas";
  const disabled = Array.isArray(raw.disabled)
    ? (raw.disabled.filter((k) => THEME_KEYS.includes(k as ThemeKey)) as ThemeKey[])
    : [];
  return { mode, forced, disabled };
}

/**
 * The stored settings. Cached per render so the layout, the header and the
 * footer share one read, and tolerant of an unreachable database so the
 * public site still renders (undressed) if Supabase is down.
 */
export const getSeasonalSettings = cache(async (): Promise<SeasonalSettings> => {
  const db = createPublicClient();
  if (!db) return DEFAULT_SEASONAL;
  try {
    const { data } = await db
      .from("site_settings")
      .select("value")
      .eq("key", SEASONAL_KEY)
      .maybeSingle();
    return parseSeasonalSettings(data?.value);
  } catch {
    return DEFAULT_SEASONAL;
  }
});

/** Today in Ghana, which keeps GMT all year, so UTC is the local day. */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** The theme the settings and the calendar agree on, or null for a plain site. */
export function resolveTheme(
  settings: SeasonalSettings,
  day: string,
): SeasonalTheme | null {
  if (settings.mode === "off") return null;
  if (settings.mode === "forced") return themeByKey(settings.forced);
  return (
    THEMES.find(
      (theme) =>
        !settings.disabled.includes(theme.key) && themeCoversDay(theme, day),
    ) ?? null
  );
}

/** The dressing in force right now, for the public site to render. */
export const getActiveTheme = cache(async (): Promise<SeasonalTheme | null> => {
  return resolveTheme(await getSeasonalSettings(), today());
});
