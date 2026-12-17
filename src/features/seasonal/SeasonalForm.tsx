"use client";

import { CheckCircle2, Save } from "lucide-react";
import { useActionState, useState } from "react";
import { saveSeasonalSettings, type SeasonalState } from "./actions";
import type { SeasonalMode, SeasonalSettings } from "./settings";
import { THEMES, type ThemeKey } from "./themes";

const MODES: Array<{ value: SeasonalMode; label: string; hint: string }> = [
  {
    value: "auto",
    label: "Follow the calendar",
    hint: "Each dressing appears on its own dates and clears itself afterwards.",
  },
  {
    value: "forced",
    label: "Always show one",
    hint: "Keeps the chosen dressing up whatever the date. Useful for a preview.",
  },
  {
    value: "off",
    label: "Plain site",
    hint: "No dressing at any time of year.",
  },
];

/**
 * The holiday dressing switch. Windows are shown as text beside each theme,
 * so an admin can see what is coming without reading the code.
 */
export function SeasonalForm({
  settings,
  windows,
}: {
  settings: SeasonalSettings;
  /** Next window per theme, already worded for display. */
  windows: Record<ThemeKey, string>;
}) {
  const [state, formAction, pending] = useActionState<SeasonalState, FormData>(
    saveSeasonalSettings,
    { error: null },
  );
  const [mode, setMode] = useState<SeasonalMode>(settings.mode);
  const [forced, setForced] = useState<ThemeKey>(settings.forced);
  const [enabled, setEnabled] = useState<Set<ThemeKey>>(
    () => new Set(THEMES.map((t) => t.key).filter((k) => !settings.disabled.includes(k))),
  );

  const toggle = (key: ThemeKey) =>
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <form action={formAction} className="space-y-6">
      <fieldset className="rounded-lg border border-line bg-white p-6">
        <legend className="px-1 text-sm font-bold text-navy">When to dress the site</legend>
        <div className="mt-3 space-y-3">
          {MODES.map((m) => (
            <label key={m.value} className="flex cursor-pointer items-start gap-3">
              <input
                type="radio"
                name="mode"
                value={m.value}
                checked={mode === m.value}
                onChange={() => setMode(m.value)}
                className="mt-1 h-4 w-4 border-line accent-brand"
              />
              <span>
                <span className="block text-sm font-semibold text-navy">{m.label}</span>
                <span className="block text-xs text-slate-body">{m.hint}</span>
              </span>
            </label>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <label htmlFor="forced" className="text-xs font-semibold uppercase tracking-wide text-slate-body">
            Dressing to keep up
          </label>
          <select
            id="forced"
            name="forced"
            value={forced}
            onChange={(e) => setForced(e.target.value as ThemeKey)}
            disabled={mode !== "forced"}
            className="rounded-md border border-line bg-white px-2.5 py-1.5 text-sm font-medium text-navy outline-none focus:border-brand disabled:opacity-50"
          >
            {THEMES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </fieldset>

      <fieldset className="rounded-lg border border-line bg-white p-6">
        <legend className="px-1 text-sm font-bold text-navy">Which holidays</legend>
        <p className="mt-1 text-xs text-slate-body">
          A holiday that is switched off is skipped while the site follows the
          calendar. It can still be chosen above.
        </p>
        <div className="mt-4 space-y-3">
          {THEMES.map((theme) => {
            const on = enabled.has(theme.key);
            return (
              <label
                key={theme.key}
                className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors ${
                  on ? "border-brand bg-mist/60" : "border-line bg-white hover:border-brand/50"
                }`}
              >
                <input
                  type="checkbox"
                  name="enabled"
                  value={theme.key}
                  checked={on}
                  onChange={() => toggle(theme.key)}
                  className="mt-1 h-4 w-4 rounded border-line accent-brand"
                />
                {/* The same drawing the site and the tab icon use. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/seasonal/${theme.key}.svg`}
                  alt=""
                  aria-hidden
                  className="h-10 w-10 shrink-0 object-contain"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-navy">{theme.label}</span>
                  <span className="block text-xs text-slate-body">{theme.blurb}</span>
                  <span className="mt-1 block text-xs font-medium text-brand-dark">
                    {windows[theme.key]}
                  </span>
                  <span className="mt-2 flex gap-1">
                    {theme.garland.colours.map((c) => (
                      <span
                        key={c}
                        className="h-3 w-3 rounded-full border border-line"
                        style={{ background: c }}
                      />
                    ))}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded bg-brand px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden />
          {pending ? "Saving..." : "Save appearance"}
        </button>
        {state.saved && !pending ? (
          <span
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-dark"
            role="status"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            Saved. The public site updates straight away.
          </span>
        ) : null}
        {state.error ? (
          <span className="text-sm font-semibold text-red-700" role="alert">
            {state.error}
          </span>
        ) : null}
      </div>
    </form>
  );
}
