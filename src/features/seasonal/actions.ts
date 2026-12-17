"use server";

import { revalidatePath } from "next/cache";
import { requireCapability } from "@/features/capabilities/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SEASONAL_KEY, parseSeasonalSettings } from "./settings";
import { THEME_KEYS } from "./themes";

export interface SeasonalState {
  error: string | null;
  saved?: boolean;
}

/**
 * Saves the holiday dressing settings. Every public page is cached and
 * refreshed in the background, so the public layout is revalidated here;
 * without that the change would wait for the next refresh.
 */
export async function saveSeasonalSettings(
  _prev: SeasonalState,
  formData: FormData,
): Promise<SeasonalState> {
  await requireCapability("manage_content");

  const on = new Set(formData.getAll("enabled").map(String));
  const value = parseSeasonalSettings({
    mode: formData.get("mode"),
    forced: formData.get("forced"),
    disabled: THEME_KEYS.filter((key) => !on.has(key)),
  });

  const db = createSupabaseAdminClient();
  const { error } = await db
    .from("site_settings")
    .upsert(
      { key: SEASONAL_KEY, value, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
  if (error) return { error: error.message };

  revalidatePath("/[locale]", "layout");
  revalidatePath("/admin/appearance");
  return { error: null, saved: true };
}
