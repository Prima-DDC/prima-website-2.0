"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCapability } from "@/features/capabilities/service";
import { notify } from "@/features/notifications/notify";
import { getRoles, roleExists } from "@/features/roles/queries";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface UsersState {
  error: string | null;
  success?: string;
}

const roleSchema = z.string().trim().min(1).max(60);

/**
 * The primary role is the most privileged one held (roles are ordered by
 * `sort`, admin first). It drives display and the default landing area, and
 * is always a member of the assigned set.
 */
async function primaryRole(assigned: string[]): Promise<string> {
  const ordered = await getRoles();
  return ordered.find((r) => assigned.includes(r.key))?.key ?? assigned[0];
}

/**
 * Replaces a user's assigned roles: mirrors the primary onto profiles.role
 * (a DB trigger keeps it in the set) and reconciles the profile_roles rows.
 */
async function setUserRoles(
  db: ReturnType<typeof createSupabaseAdminClient>,
  userId: string,
  roles: string[],
): Promise<void> {
  const primary = await primaryRole(roles);
  await db.from("profiles").update({ role: primary }).eq("id", userId);
  await db
    .from("profile_roles")
    .delete()
    .eq("profile_id", userId)
    .not("role", "in", `(${roles.map((r) => `"${r}"`).join(",")})`);
  await db
    .from("profile_roles")
    .upsert(
      roles.map((role) => ({ profile_id: userId, role })),
      { onConflict: "profile_id,role" },
    );
}

const inviteSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().max(200).optional().or(z.literal("")),
  role: roleSchema,
});

export async function sendPasswordReset(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  await requireCapability("manage_users");
  const email = z.string().trim().email().parse(formData.get("email"));

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/confirm`,
  });
  if (error) return { error: error.message };
  return { error: null, success: `Password reset email sent to ${email}.` };
}

const setPasswordSchema = z.object({
  password: z.string().min(10, "Password must be at least 10 characters."),
  confirm: z.string(),
});

/**
 * Sets a user's password directly, for when an emailed reset link is not an
 * option. The admin passes the new password to the user out of band, and the
 * user is told their password changed so an unexpected change is noticed.
 */
export async function adminSetUserPassword(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  const acting = await requireCapability("manage_users");
  const userId = z.string().uuid().parse(formData.get("userId"));

  // Admins change their own password on their profile, where the active
  // session is rotated along with it.
  if (userId === acting.id) {
    return { error: "Change your own password on your profile page." };
  }

  const parsed = setPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.password !== parsed.data.confirm) {
    return { error: "Passwords do not match." };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.updateUserById(userId, {
    password: parsed.data.password,
  });
  if (error) return { error: error.message };

  await notify([userId], {
    title: "Your password was changed",
    body: "An administrator set a new password on your account. If you were not expecting this, contact administration right away.",
    link: "/portal/profile",
  });

  return {
    error: null,
    success: `Password updated for ${data.user.email ?? "this user"}.`,
  };
}

/**
 * Clears a user's two-factor enrollment, for someone who has lost the
 * authenticator they set up. Deleting a verified factor also ends their open
 * sessions, so the next sign-in needs only their password.
 */
export async function adminDisableMfa(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  const acting = await requireCapability("manage_users");
  const userId = z.string().uuid().parse(formData.get("userId"));

  if (userId === acting.id) {
    return {
      error: "Manage your own two-factor authentication on your profile page.",
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) return { error: error.message };

  const factors = data?.factors ?? [];
  if (factors.length === 0) {
    return { error: "This user does not have two-factor authentication set up." };
  }

  // Unverified leftovers go too, so a fresh enrollment cannot hit the limit.
  for (const factor of factors) {
    const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({
      id: factor.id,
      userId,
    });
    if (deleteError) return { error: deleteError.message };
  }

  await notify([userId], {
    title: "Two-factor authentication was switched off",
    body: "Administration removed the authenticator on your account, so your next sign-in needs only your password. You can set it up again from your profile.",
    link: "/portal/profile",
  });

  revalidatePath(`/admin/users/${userId}`);
  return {
    error: null,
    success:
      "Two-factor authentication is off. They can sign in with their password and enroll again.",
  };
}

/**
 * Resends the invitation email to a user who has not accepted it yet.
 * Re-inviting a still-pending user issues a fresh link and email; a user who
 * has already accepted is reported back so the admin uses a reset instead.
 */
export async function resendInvite(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  await requireCapability("manage_users");
  const email = z.string().trim().email().parse(formData.get("email"));

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/confirm`,
  });
  if (error) {
    const alreadyActive = /registered|already/i.test(error.message);
    return {
      error: alreadyActive
        ? "This user has already accepted their invitation. Use Reset password instead."
        : error.message,
    };
  }
  return { error: null, success: `Invitation resent to ${email}.` };
}

export async function deleteUser(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  const acting = await requireCapability("manage_users");
  const userId = z.string().uuid().parse(formData.get("userId"));

  // An admin cannot delete themselves; prevents locking everyone out.
  if (userId === acting.id) {
    return { error: "You cannot delete your own account." };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: error.message };

  revalidatePath("/admin/users");
  return { error: null, success: "User deleted." };
}

export async function inviteUser(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  await requireCapability("manage_users");

  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    fullName: formData.get("fullName"),
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: "Enter a valid email and role." };
  if (!(await roleExists(parsed.data.role))) return { error: "Unknown role." };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(
    parsed.data.email,
    {
      data: { full_name: parsed.data.fullName || "" },
      redirectTo: `${siteUrl}/auth/confirm`,
    },
  );
  if (error) return { error: error.message };

  if (data.user) {
    // New auth users are created with the default role; set the invited role
    // as their sole role rather than adding to it.
    await setUserRoles(admin, data.user.id, [parsed.data.role]);
    await admin
      .from("profiles")
      .update({ full_name: parsed.data.fullName || null })
      .eq("id", data.user.id);
  }

  revalidatePath("/admin/users");
  return { error: null, success: `Invitation sent to ${parsed.data.email}.` };
}

const staffSchema = z.object({
  userId: z.string().uuid(),
  roles: z.array(roleSchema).min(1, "Assign at least one role."),
  leaveEntitlement: z.coerce.number().int().refine((n) => [15, 18, 21, 30].includes(n), {
    message: "Leave entitlement must be 15, 18, 21, or 30",
  }),
  firstName: z.string().trim().max(100).optional().or(z.literal("")),
  lastName: z.string().trim().max(100).optional().or(z.literal("")),
  jobTitle: z.string().trim().max(150).optional().or(z.literal("")),
  division: z.string().trim().max(150).optional().or(z.literal("")),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  businessLine: z.string().trim().max(50).optional().or(z.literal("")),
  directLine: z.string().trim().max(50).optional().or(z.literal("")),
  whatsappNumber: z.string().trim().max(50).optional().or(z.literal("")),
  altEmail: z.string().trim().email().max(320).optional().or(z.literal("")),
});

/** Full staff record editor: identity and employment fields are admin-only. */
export async function adminUpdateUser(
  _prev: UsersState,
  formData: FormData,
): Promise<UsersState> {
  const acting = await requireCapability("manage_users");

  const parsed = staffSchema.safeParse({
    userId: formData.get("userId"),
    roles: [...new Set(formData.getAll("roles").map((r) => String(r)))],
    leaveEntitlement: formData.get("leaveEntitlement"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    jobTitle: formData.get("jobTitle"),
    division: formData.get("division"),
    startDate: formData.get("startDate"),
    businessLine: formData.get("businessLine"),
    directLine: formData.get("directLine"),
    whatsappNumber: formData.get("whatsappNumber"),
    altEmail: formData.get("altEmail"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `${issue.path.join(".")}: ${issue.message}` };
  }
  const d = parsed.data;
  for (const role of d.roles) {
    if (!(await roleExists(role))) return { error: `Unknown role: ${role}.` };
  }

  // An admin must not strip their own admin role and lock themselves out.
  if (
    d.userId === acting.id &&
    acting.roles.includes("admin") &&
    !d.roles.includes("admin")
  ) {
    return { error: "You cannot remove your own admin role." };
  }

  const fullName = [d.firstName, d.lastName].filter(Boolean).join(" ");
  const admin = createSupabaseAdminClient();
  await setUserRoles(admin, d.userId, d.roles);
  const { error } = await admin
    .from("profiles")
    .update({
      leave_entitlement: d.leaveEntitlement,
      first_name: d.firstName || null,
      last_name: d.lastName || null,
      full_name: fullName || null,
      job_title: d.jobTitle || null,
      division: d.division || null,
      start_date: d.startDate || null,
      contract_staff: formData.get("contractStaff") === "on",
      business_line: d.businessLine || null,
      direct_line: d.directLine || null,
      whatsapp_number: d.whatsappNumber || null,
      alt_email: d.altEmail || null,
    })
    .eq("id", d.userId);
  if (error) return { error: error.message };

  if (d.userId !== acting.id) {
    await notify([d.userId], {
      title: "Your staff record was updated",
      body: "Administration updated your identity or employment details. Review them on your profile.",
      link: "/portal/profile",
    });
  }

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${d.userId}`);
  return { error: null, success: "Staff record updated." };
}
