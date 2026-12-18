"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCapability } from "@/features/capabilities/service";
import { notify } from "@/features/notifications/notify";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { CASE_PRIORITIES, CASE_STATUSES, CASE_TYPES } from "./config";

export interface CaseState {
  error: string | null;
  success?: string | null;
}

const optionalDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
  .optional()
  .or(z.literal("").transform(() => undefined));

const caseSchema = z
  .object({
    title: z.string().trim().min(3, "Give the case a title.").max(200),
    clientName: z.string().trim().min(2, "Name the client.").max(200),
    caseType: z.enum(CASE_TYPES),
    status: z.enum(CASE_STATUSES),
    priority: z.enum(CASE_PRIORITIES),
    assignedTo: z
      .string()
      .uuid()
      .optional()
      .or(z.literal("").transform(() => undefined)),
    openedOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Give the date it opened."),
    dueOn: optionalDate,
    summary: z
      .string()
      .trim()
      .max(4000)
      .optional()
      .or(z.literal("").transform(() => undefined)),
  })
  .refine((v) => !v.dueOn || v.dueOn >= v.openedOn, {
    message: "The due date cannot fall before the case was opened.",
    path: ["dueOn"],
  });

function readForm(formData: FormData) {
  return caseSchema.safeParse({
    title: formData.get("title"),
    clientName: formData.get("clientName"),
    caseType: formData.get("caseType"),
    status: formData.get("status"),
    priority: formData.get("priority"),
    assignedTo: formData.get("assignedTo"),
    openedOn: formData.get("openedOn"),
    dueOn: formData.get("dueOn"),
    summary: formData.get("summary"),
  });
}

/**
 * completed_on is kept in step with the status rather than being a field
 * someone has to remember: completing a case stamps today unless a date is
 * already on it, and reopening one clears the stamp.
 */
function completionDate(status: string, existing: string | null): string | null {
  if (status !== "completed") return null;
  return existing ?? new Date().toISOString().slice(0, 10);
}

/**
 * A case run in the PDDC IIMS is mirrored into this register and is edited
 * there, not here.
 *
 * The database refuses the write too, by trigger, which is what actually
 * guarantees the two cannot diverge. This exists so the person reading the
 * screen gets a sentence telling them where to go instead of a constraint
 * name.
 */
const MIRRORED_CASE_IS_READ_ONLY =
  "This case is run in the PDDC IIMS. Open it there to change it; this register mirrors it.";

async function isMirroredCase(id: string): Promise<boolean> {
  const db = createSupabaseAdminClient();
  const { data } = await db.from("cases").select("source").eq("id", id).maybeSingle();
  return data?.source === "iims";
}

export async function createCase(
  _prev: CaseState,
  formData: FormData,
): Promise<CaseState> {
  const acting = await requireCapability("manage_cases");
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the case details." };
  }
  const v = parsed.data;

  const db = createSupabaseAdminClient();
  const { data, error } = await db
    .from("cases")
    .insert({
      title: v.title,
      client_name: v.clientName,
      case_type: v.caseType,
      status: v.status,
      priority: v.priority,
      assigned_to: v.assignedTo ?? null,
      opened_on: v.openedOn,
      due_on: v.dueOn ?? null,
      completed_on: completionDate(v.status, null),
      summary: v.summary ?? null,
      created_by: acting.id,
    })
    .select("id, case_number")
    .single();
  if (error || !data) return { error: error?.message ?? "Could not open the case." };

  if (v.assignedTo && v.assignedTo !== acting.id) {
    await notify([v.assignedTo], {
      title: `Case ${data.case_number} assigned to you`,
      body: v.title,
      link: `/admin/cases/${data.id}`,
    });
  }

  revalidatePath("/admin/cases");
  revalidatePath("/admin");
  redirect(`/admin/cases/${data.id}`);
}

export async function updateCase(
  _prev: CaseState,
  formData: FormData,
): Promise<CaseState> {
  const acting = await requireCapability("manage_cases");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Unknown case." };
  if (await isMirroredCase(id.data)) return { error: MIRRORED_CASE_IS_READ_ONLY };
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the case details." };
  }
  const v = parsed.data;

  const db = createSupabaseAdminClient();
  const { data: before } = await db
    .from("cases")
    .select("assigned_to, completed_on, case_number")
    .eq("id", id.data)
    .maybeSingle();
  if (!before) return { error: "Unknown case." };

  const { error } = await db
    .from("cases")
    .update({
      title: v.title,
      client_name: v.clientName,
      case_type: v.caseType,
      status: v.status,
      priority: v.priority,
      assigned_to: v.assignedTo ?? null,
      opened_on: v.openedOn,
      due_on: v.dueOn ?? null,
      completed_on: completionDate(v.status, before.completed_on),
      summary: v.summary ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id.data);
  if (error) return { error: error.message };

  // Only tell someone when the case has just become theirs.
  if (v.assignedTo && v.assignedTo !== before.assigned_to && v.assignedTo !== acting.id) {
    await notify([v.assignedTo], {
      title: `Case ${before.case_number} assigned to you`,
      body: v.title,
      link: `/admin/cases/${id.data}`,
    });
  }

  revalidatePath("/admin/cases");
  revalidatePath(`/admin/cases/${id.data}`);
  revalidatePath("/admin");
  return { error: null, success: "Case updated." };
}

export async function deleteCase(formData: FormData): Promise<void> {
  await requireCapability("manage_cases");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  // A mirrored case is removed by closing it in the IIMS, which withdraws it
  // from this register. Deleting it here would be undone by the next sync.
  if (await isMirroredCase(id.data)) redirect(`/admin/cases/${id.data}`);
  const db = createSupabaseAdminClient();
  await db.from("cases").delete().eq("id", id.data);
  revalidatePath("/admin/cases");
  revalidatePath("/admin");
  redirect("/admin/cases");
}
