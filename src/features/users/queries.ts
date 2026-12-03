import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Whether a user signs in with an authenticator app. `null` means the factor
 * list could not be read, so the admin screen says so rather than claiming
 * two-factor authentication is off.
 */
export async function getMfaEnabled(userId: string): Promise<boolean | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) {
    console.error("mfa listFactors failed:", error.message);
    return null;
  }
  return (data?.factors ?? []).some((f) => f.status === "verified");
}
