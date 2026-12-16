import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  DOC_CONFIG,
  documentTotal,
  MONEY_DOC_TYPES,
  moneyCategory,
  type DocType,
} from "@/features/ops/config";
import { collectedAmount, outstandingAmount, type PaymentStatus } from "./payments";

export interface MoneyRow {
  id: string;
  docNumber: string;
  docType: DocType;
  typeLabel: string;
  category: "receivable" | "payable";
  currency: string;
  amount: number;
  status: string;
  paymentStatus: PaymentStatus;
  /** Received so far: the total when fully paid, the part payment otherwise. */
  collected: number;
  outstanding: number;
  paidAt: string | null;
  paymentRef: string | null;
  submitter: string;
  createdAt: string;
}

export interface AccountingFilters {
  status?: string;
  type?: string;
  currency?: string;
  from?: string;
  to?: string;
}

/** Every money document (the five types that carry a currency), shaped for
 * reporting with its computed amount. Admin client: gated by the caller. */
export async function getMoneyRows(f: AccountingFilters): Promise<MoneyRow[]> {
  const db = createSupabaseAdminClient();
  let q = db
    .from("ops_documents")
    .select(
      "id, doc_type, doc_number, data, status, payment_status, amount_paid, paid_at, payment_ref, created_at, profiles:submitted_by (full_name, email)",
    )
    .in("doc_type", MONEY_DOC_TYPES)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (f.status) q = q.eq("status", f.status);
  if (f.type) q = q.eq("doc_type", f.type);
  if (f.from) q = q.gte("created_at", f.from);
  if (f.to) q = q.lte("created_at", `${f.to}T23:59:59`);
  const { data } = await q;

  const rows: MoneyRow[] = [];
  for (const d of data ?? []) {
    const dt = d.doc_type as DocType;
    const docData = d.data as Record<string, unknown>;
    const currency = String(docData?.currency ?? "");
    if (f.currency && currency !== f.currency) continue;
    const submitter = d.profiles as unknown as {
      full_name: string | null;
      email: string;
    } | null;
    const amount = documentTotal(dt, docData) ?? 0;
    const amountPaid = Number(d.amount_paid ?? 0);
    rows.push({
      id: d.id,
      docNumber: d.doc_number,
      docType: dt,
      typeLabel: DOC_CONFIG[dt].title,
      category: moneyCategory(dt),
      currency,
      amount,
      status: d.status,
      paymentStatus: d.payment_status as PaymentStatus,
      collected: collectedAmount(d.payment_status, amount, amountPaid),
      outstanding: outstandingAmount(d.payment_status, amount, amountPaid),
      paidAt: d.paid_at,
      paymentRef: d.payment_ref,
      submitter: submitter?.full_name || submitter?.email || "Unknown",
      createdAt: d.created_at,
    });
  }
  return rows;
}

export interface Bucket {
  currency: string;
  approved: number;
  paid: number;
  outstanding: number;
  count: number;
}

/**
 * Approved money totals grouped by category (payable vs receivable), then by
 * currency. Currencies are never combined, so GHS and any USD/EUR stay separate.
 */
export function summarize(
  rows: MoneyRow[],
): Record<"payable" | "receivable", Bucket[]> {
  const groups: Record<"payable" | "receivable", Record<string, Bucket>> = {
    payable: {},
    receivable: {},
  };
  for (const r of rows) {
    if (r.status !== "approved") continue;
    const g = (groups[r.category][r.currency] ??= {
      currency: r.currency,
      approved: 0,
      paid: 0,
      outstanding: 0,
      count: 0,
    });
    g.approved += r.amount;
    g.count += 1;
    g.paid += r.collected;
    g.outstanding += r.outstanding;
  }
  const sort = (b: Record<string, Bucket>) =>
    Object.values(b).sort((a, z) => a.currency.localeCompare(z.currency));
  return { payable: sort(groups.payable), receivable: sort(groups.receivable) };
}

/** Builds a CSV (audit export) of the given rows. */
export function rowsToCsv(rows: MoneyRow[]): string {
  const head = [
    "Document",
    "Type",
    "Category",
    "Submitter",
    "Currency",
    "Amount",
    "Received",
    "Outstanding",
    "Status",
    "Payment",
    "Paid on",
    "Payment reference",
    "Created",
  ];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = rows.map((r) =>
    [
      r.docNumber,
      r.typeLabel,
      r.category,
      r.submitter,
      r.currency,
      r.amount.toFixed(2),
      r.collected.toFixed(2),
      r.outstanding.toFixed(2),
      r.status,
      r.paymentStatus,
      r.paidAt ? r.paidAt.slice(0, 10) : "",
      r.paymentRef ?? "",
      r.createdAt.slice(0, 10),
    ]
      .map((c) => esc(String(c)))
      .join(","),
  );
  return [head.map(esc).join(","), ...lines].join("\n");
}
