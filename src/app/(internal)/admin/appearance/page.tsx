import { requireCapability } from "@/features/capabilities/service";
import { SeasonalForm } from "@/features/seasonal/SeasonalForm";
import {
  getSeasonalSettings,
  resolveTheme,
  today,
} from "@/features/seasonal/settings";
import {
  THEMES,
  nextWindow,
  occasionOn,
  type ThemeKey,
} from "@/features/seasonal/themes";

export const dynamic = "force-dynamic";

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const readable = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));

/** "6 March 2027" for a single day, "1 to 6 January 2027" for a run. */
function windowLabel(from: string, to: string): string {
  return from === to ? readable(from) : `${readable(from)} to ${readable(to)}`;
}

export default async function AppearancePage() {
  await requireCapability("manage_content");
  const settings = await getSeasonalSettings();
  const day = today();
  const active = resolveTheme(settings, day);

  // The soonest window per theme, so an admin can see what is coming.
  const windows = Object.fromEntries(
    THEMES.map((theme) => {
      const next = theme.occasions
        .map((occasion) => {
          const window = nextWindow(occasion, day);
          return window ? { ...window, name: occasion.name } : null;
        })
        .filter((w) => w !== null)
        .sort((a, b) => a.from.localeCompare(b.from))[0];
      if (!next) return [theme.key, "No dates on file; choose it above to show it."];
      const when = windowLabel(next.from, next.to);
      return [
        theme.key,
        next.from <= day ? `Running now: ${next.name}, ${when}` : `Next: ${next.name}, ${when}`,
      ];
    }),
  ) as Record<ThemeKey, string>;

  const occasion = active ? occasionOn(active, day) : null;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-navy">Appearance</h1>
      <p className="mt-1 text-sm text-slate-body">
        Holiday dressing for the public website: falling decorations, a
        garland under the header, an ornament on the logo and a matching tab
        icon. The workspace is never dressed.
      </p>

      <div className="mt-6 rounded-lg border border-line bg-mist/50 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-body">
          Showing right now
        </p>
        <p className="mt-1 text-lg font-bold text-navy">
          {active ? active.label : "Plain site"}
        </p>
        <p className="mt-1 text-sm text-slate-body">
          {active
            ? settings.mode === "forced"
              ? "Kept up by hand, whatever the date."
              : occasion
                ? `On the calendar for ${occasion.name}.`
                : "On the calendar."
            : settings.mode === "off"
              ? "Dressing is switched off."
              : "No holiday falls today."}
        </p>
      </div>

      <div className="mt-8">
        <SeasonalForm settings={settings} windows={windows} />
      </div>

      <p className="mt-6 text-xs text-slate-body">
        Eid moves with the lunar calendar, so those dates are estimates. If a
        sighting lands a day either side, keep the Eid dressing up by hand for
        the day.
      </p>
    </div>
  );
}
