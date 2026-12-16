"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCapability } from "@/features/capabilities/service";
import {
  MONEY_DOC_TYPES,
  documentTotal,
  formatMoney,
  type DocType,
} from "@/features/ops/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PAYMENT_LABELS, PAYMENT_STATUSES, type PaymentStatus } from "./payments";

export interface AccountingState {
  error: string | null;
  success?: string;
}

const schema = z.object({
  docId: z.string().uuid(),
  status: z.enum(PAYMENT_STATUSES),
  // Both fields are only rendered for the states that use them, so an absent
  // field arrives as null and has to be accepted. Typed by hand, so
  // "1,250.40" is read as written.
  amountPaid: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? Number(v.replace(/,/g, "")) : 0)),
  reference: z.string().trim().max(200).nullish(),
});

/**
 * Sets how much of an approved money document has been settled: nothing, part
 * of it, or all of it. One action for all three so a correction is the same
 * move as the original entry.
 */
export async function setPaymentStatus(
  _prev: AccountingState,
  formData: FormData,
): Promise<AccountingState> {
  await requireCapability("manage_accounting");

  const parsed = schema.safeParse({
    docId: formData.get("docId"),
    status: formData.get("status"),
    amountPaid: formData.get("amountPaid"),
    reference: formData.get("reference"),
  });
  if (!parsed.success) return { error: "Choose a payment state." };
  const { docId, status, amountPaid, reference } = parsed.data;

  const db = createSupabaseAdminClient();
  const { data: doc } = await db
    .from("ops_documents")
    .select("id, doc_type, status, data, payment_ref")
    .eq("id", docId)
    .maybeSingle();
  if (!doc) return { error: "Document not found." };

  const docType = doc.doc_type as DocType;
  if (!MONEY_DOC_TYPES.includes(docType)) {
    return { error: "This document has no monetary amount." };
  }
  if (doc.status !== "approved") {
    return { error: "Only approved documents can carry a payment." };
  }

  const data = doc.data as Record<string, unknown>;
  const total = documentTotal(docType, data) ?? 0;
  const currency = String(data.currency ?? "");

  if (status === "partial") {
    if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
      return { error: "Enter the amount received." };
    }
    if (amountPaid >= total) {
      return {
        error: `A part payment must be less than the ${formatMoney(total, currency)} total. Use "Fully paid" instead.`,
      };
    }
  }

  const update: Record<string, unknown> = {
    payment_status: status,
    amount_paid: status === "partial" ? amountPaid : 0,
    // The date of the most recent payment, so collections can be placed in a
    // month. Cleared when the document goes back to unpaid.
    paid_at: status === "unpaid" ? null : new Date().toISOString(),
    payment_ref: status === "unpaid" ? null : reference || doc.payment_ref || null,
  };

  const { error } = await db.from("ops_documents").update(update).eq("id", docId);
  if (error) return { error: error.message };

  revalidatePath("/admin/accounting");
  revalidatePath(`/admin/ops/${docId}`);
  revalidatePath("/admin/kpi/receivables");
  revalidatePath("/admin/kpi/revenue");
  revalidatePath("/admin");

  const outstanding = total - (status === "paid" ? total : status === "partial" ? amountPaid : 0);
  return {
    error: null,
    success:
      status === "partial"
        ? `${PAYMENT_LABELS[status]}: ${formatMoney(outstanding, currency)} still owed.`
        : `Marked ${PAYMENT_LABELS[status as PaymentStatus].toLowerCase()}.`,
  };
}
