"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCapability } from "@/features/capabilities/service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface CashState {
  error: string | null;
  success?: string | null;
}

const CURRENCY = /^[A-Z]{3}$/;

const accountSchema = z.object({
  name: z.string().trim().min(2, "Name the account.").max(120),
  bank: z.string().trim().min(2, "Name the bank.").max(120),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(CURRENCY, "Use a three-letter currency code, such as GHS."),
  country: z.string().trim().min(2).max(60),
});

export async function addCashAccount(
  _prev: CashState,
  formData: FormData,
): Promise<CashState> {
  await requireCapability("manage_accounting");
  const parsed = accountSchema.safeParse({
    name: formData.get("name"),
    bank: formData.get("bank"),
    currency: formData.get("currency"),
    country: formData.get("country"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the account details." };
  }

  const db = createSupabaseAdminClient();
  const { error } = await db.from("cash_accounts").insert(parsed.data);
  if (error) return { error: error.message };

  revalidatePath("/admin/accounting/cash");
  revalidatePath("/admin/kpi/cash");
  revalidatePath("/admin");
  return { error: null, success: `${parsed.data.name} added.` };
}

const balanceSchema = z.object({
  accountId: z.string().uuid("Choose an account."),
  // Accepts "1,250.40" as typed, and negatives for an overdrawn account.
  balance: z
    .string()
    .trim()
    .min(1, "Enter the balance.")
    .transform((v) => Number(v.replace(/,/g, "")))
    .refine((n) => Number.isFinite(n), "Enter the balance as a number."),
  asOf: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Give the date of the balance."),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export async function recordBalance(
  _prev: CashState,
  formData: FormData,
): Promise<CashState> {
  const acting = await requireCapability("manage_accounting");
  const parsed = balanceSchema.safeParse({
    accountId: formData.get("accountId"),
    balance: formData.get("balance"),
    asOf: formData.get("asOf"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the balance." };
  }
  const v = parsed.data;
  if (v.asOf > new Date().toISOString().slice(0, 10)) {
    return { error: "A balance cannot be dated in the future." };
  }

  // One reading per account per day; recording the same day again corrects it.
  const db = createSupabaseAdminClient();
  const { error } = await db.from("cash_balances").upsert(
    {
      account_id: v.accountId,
      balance: v.balance,
      as_of: v.asOf,
      note: v.note ?? null,
      recorded_by: acting.id,
    },
    { onConflict: "account_id,as_of" },
  );
  if (error) return { error: error.message };

  revalidatePath("/admin/accounting/cash");
  revalidatePath("/admin/kpi/cash");
  revalidatePath("/admin");
  return { error: null, success: `Balance recorded for ${v.asOf}.` };
}

export async function setAccountActive(formData: FormData): Promise<void> {
  await requireCapability("manage_accounting");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const active = formData.get("active") === "true";
  const db = createSupabaseAdminClient();
  await db.from("cash_accounts").update({ active }).eq("id", id.data);
  revalidatePath("/admin/accounting/cash");
  revalidatePath("/admin/kpi/cash");
  revalidatePath("/admin");
}
