import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  caseBucket,
  daysOverdue,
  turnaroundDays,
  type CaseBucket,
  type CaseRow,
} from "@/features/cases/config";
import { listCases } from "@/features/cases/queries";
import { listAccounts, totalByCurrency, type CashTotal } from "@/features/cash/queries";
import {
  DOC_CONFIG,
  MONEY_DOC_TYPES,
  businessDaysInclusive,
  documentTotal,
  moneyCategory,
  type DocType,
} from "@/features/ops/config";
import { LEAVE_BALANCE_TYPES } from "@/features/ops/stages";
import { collectedAmount, outstandingAmount } from "@/features/accounting/payments";

/* ------------------------------------------------------------------ dates */

/** The last n month keys, oldest first, e.g. ["2026-07", ..., "2026-12"]. */
export function monthKeys(n: number, from = new Date()): string[] {
  const keys: string[] = [];
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(y, m - i, 1));
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return keys;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthLabel(key: string): string {
  const month = Number(key.slice(5, 7));
  return MONTH_NAMES[month - 1] ?? key;
}

function daysBetween(fromIso: string, to = new Date()): number {
  return Math.max(0, Math.floor((to.getTime() - Date.parse(fromIso)) / 86_400_000));
}

/* ------------------------------------------------- shared document loading */

export interface MoneyDoc {
  id: string;
  docType: DocType;
  docNumber: string;
  status: string;
  paymentStatus: string;
  paidAt: string | null;
  createdAt: string;
  currency: string;
  amount: number;
  /** Received so far, and what is still owed on it. */
  collected: number;
  outstanding: number;
  data: Record<string, unknown>;
  submittedBy: string;
}

interface DocRow {
  id: string;
  doc_type: string;
  doc_number: string;
  status: string;
  payment_status: string;
  amount_paid: string | number | null;
  paid_at: string | null;
  created_at: string;
  data: Record<string, unknown>;
  submitted_by: string;
}

/** Every document once; the KPI readers slice it rather than re-querying. */
async function allDocuments(): Promise<DocRow[]> {
  const db = createSupabaseAdminClient();
  const { data } = await db
    .from("ops_documents")
    .select(
      "id, doc_type, doc_number, status, payment_status, amount_paid, paid_at, created_at, data, submitted_by",
    )
    .order("created_at", { ascending: false })
    .limit(5000);
  return (data as DocRow[] | null) ?? [];
}

function toMoneyDoc(d: DocRow): MoneyDoc {
  const docType = d.doc_type as DocType;
  const amount = documentTotal(docType, d.data) ?? 0;
  const amountPaid = Number(d.amount_paid ?? 0);
  return {
    id: d.id,
    docType,
    docNumber: d.doc_number,
    status: d.status,
    paymentStatus: d.payment_status,
    paidAt: d.paid_at,
    createdAt: d.created_at,
    currency: String(d.data?.currency ?? ""),
    amount,
    collected: collectedAmount(d.payment_status, amount, amountPaid),
    outstanding: outstandingAmount(d.payment_status, amount, amountPaid),
    data: d.data,
    submittedBy: d.submitted_by,
  };
}

/* --------------------------------------------------------------- 1. cash */

export interface CashKpi {
  totals: CashTotal[];
  accounts: Awaited<ReturnType<typeof listAccounts>>;
  /** True when no balance has ever been recorded. */
  empty: boolean;
}

export async function getCashKpi(): Promise<CashKpi> {
  const accounts = await listAccounts();
  const totals = totalByCurrency(accounts);
  return { totals, accounts, empty: totals.length === 0 };
}

/* --------------------------------------------------------- 2. receivables */

export interface ReceivableRow {
  id: string;
  docNumber: string;
  client: string;
  currency: string;
  /** The invoice total. */
  total: number;
  /** Paid so far: the full total when settled, the part payment when partial. */
  received: number;
  /** Still owed, which is what the ageing and outstanding figures count. */
  amount: number;
  dueDate: string | null;
  daysLate: number;
}

export interface ReceivablesKpi {
  /** Approved, unpaid invoices by currency. */
  outstanding: Array<{ currency: string; amount: number; count: number }>;
  overdue: Array<{ currency: string; amount: number; count: number }>;
  /** Ageing buckets by amount, in the dominant currency. */
  ageing: Array<{ label: string; amount: number; count: number }>;
  currency: string;
  rows: ReceivableRow[];
  collectedThisYear: Array<{ currency: string; amount: number }>;
}

const AGEING_BUCKETS = [
  { label: "Not yet due", min: -Infinity, max: 0 },
  { label: "1 to 30 days", min: 1, max: 30 },
  { label: "31 to 60 days", min: 31, max: 60 },
  { label: "Over 60 days", min: 61, max: Infinity },
];

export async function getReceivablesKpi(docs?: DocRow[]): Promise<ReceivablesKpi> {
  const rows = (docs ?? (await allDocuments()))
    .filter((d) => d.doc_type === "invoice")
    .map(toMoneyDoc);

  const today = new Date().toISOString().slice(0, 10);
  const open = rows.filter((r) => r.status === "approved" && r.paymentStatus !== "paid");

  /** Sums what is still owed, so a part payment lowers the figure. */
  const sumBy = (list: MoneyDoc[], pick: (d: MoneyDoc) => number) => {
    const map = new Map<string, { currency: string; amount: number; count: number }>();
    for (const r of list) {
      const e = map.get(r.currency) ?? { currency: r.currency, amount: 0, count: 0 };
      e.amount += pick(r);
      e.count += 1;
      map.set(r.currency, e);
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount);
  };

  const detail: ReceivableRow[] = open.map((r) => {
    const due = (r.data.dueDate as string) ?? null;
    return {
      id: r.id,
      docNumber: r.docNumber,
      client: String(r.data.clientName ?? "Unknown client"),
      currency: r.currency,
      total: r.amount,
      received: r.collected,
      amount: r.outstanding,
      dueDate: due,
      daysLate: due && due < today ? daysBetween(`${due}T00:00:00Z`) : 0,
    };
  });

  const outstanding = sumBy(open, (r) => r.outstanding);
  const currency = outstanding[0]?.currency ?? "GHS";
  const inCurrency = detail.filter((r) => r.currency === currency);

  const ageing = AGEING_BUCKETS.map((b) => {
    const hits = inCurrency.filter((r) => r.daysLate >= b.min && r.daysLate <= b.max);
    return {
      label: b.label,
      amount: hits.reduce((s, r) => s + r.amount, 0),
      count: hits.length,
    };
  });

  const year = new Date().getUTCFullYear();
  const collected = rows.filter(
    (r) => r.collected > 0 && r.paidAt && r.paidAt.slice(0, 4) === String(year),
  );

  return {
    outstanding,
    overdue: sumBy(
      open.filter((r) => {
        const due = r.data.dueDate as string | undefined;
        return Boolean(due && due < today);
      }),
      (r) => r.outstanding,
    ),
    ageing,
    currency,
    rows: detail.sort((a, b) => b.daysLate - a.daysLate || b.amount - a.amount),
    collectedThisYear: sumBy(collected, (r) => r.collected).map((c) => ({
      currency: c.currency,
      amount: c.amount,
    })),
  };
}

/* ------------------------------------------------------- 3. investigations */

export interface CasesKpi {
  buckets: Record<CaseBucket, number>;
  total: number;
  open: number;
  byOfficer: Array<{ label: string; value: number; hint?: string }>;
  byType: Array<{ label: string; value: number }>;
  openedByMonth: number[];
  completedByMonth: number[];
  months: string[];
  overdueCases: CaseRow[];
  medianTurnaround: number | null;
}

export async function getCasesKpi(cases?: CaseRow[]): Promise<CasesKpi> {
  const rows = cases ?? (await listCases());
  const buckets: Record<CaseBucket, number> = {
    assigned: 0,
    ongoing: 0,
    completed: 0,
    overdue: 0,
  };
  for (const c of rows) buckets[caseBucket(c)] += 1;

  const officers = new Map<string, number>();
  const types = new Map<string, number>();
  for (const c of rows) {
    if (caseBucket(c) !== "completed") {
      officers.set(c.assignedToName ?? "Unassigned", (officers.get(c.assignedToName ?? "Unassigned") ?? 0) + 1);
    }
    types.set(c.caseType, (types.get(c.caseType) ?? 0) + 1);
  }

  const months = monthKeys(12);
  const openedByMonth = months.map(
    (m) => rows.filter((c) => c.openedOn.slice(0, 7) === m).length,
  );
  const completedByMonth = months.map(
    (m) => rows.filter((c) => c.completedOn?.slice(0, 7) === m).length,
  );

  const turnarounds = rows
    .map(turnaroundDays)
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b);
  const medianTurnaround =
    turnarounds.length === 0
      ? null
      : turnarounds[Math.floor((turnarounds.length - 1) / 2)];

  return {
    buckets,
    total: rows.length,
    open: rows.length - buckets.completed,
    byOfficer: [...officers.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10),
    byType: [...types.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value),
    openedByMonth,
    completedByMonth,
    months,
    overdueCases: rows
      .filter((c) => caseBucket(c) === "overdue")
      .sort((a, b) => daysOverdue(b) - daysOverdue(a)),
    medianTurnaround,
  };
}

/* ------------------------------------------------- 4. human resources */

export interface HrKpi {
  headcount: number;
  byRole: Array<{ label: string; value: number }>;
  absenceByMonth: number[];
  months: string[];
  absenceDaysThisYear: number;
  topSubmitters: Array<{ label: string; value: number }>;
  pendingOwnRequests: number;
  openTickets: number;
  staffOnLeaveToday: Array<{ name: string; until: string }>;
}

export async function getHrKpi(docs?: DocRow[]): Promise<HrKpi> {
  const db = createSupabaseAdminClient();
  const documents = docs ?? (await allDocuments());

  const [{ data: profiles }, { data: roleRows }, { data: tickets }] = await Promise.all([
    db.from("profiles").select("id, full_name, first_name, last_name, email"),
    db.from("profile_roles").select("role"),
    db.from("support_tickets").select("id, status"),
  ]);

  const nameOf = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email,
    ]),
  );

  const roleCounts = new Map<string, number>();
  for (const r of roleRows ?? []) roleCounts.set(r.role, (roleCounts.get(r.role) ?? 0) + 1);

  // Absence: approved leave and excuse duty, counted in business days.
  const months = monthKeys(12);
  const absenceByMonth = months.map(() => 0);
  const today = new Date().toISOString().slice(0, 10);
  const year = String(new Date().getUTCFullYear());
  let absenceDaysThisYear = 0;
  const onLeaveToday: Array<{ name: string; until: string }> = [];

  for (const d of documents) {
    const type = d.doc_type as DocType;
    if (!(LEAVE_BALANCE_TYPES as readonly DocType[]).includes(type)) continue;
    if (d.status !== "approved") continue;
    const cfg = DOC_CONFIG[type].leaveBalance;
    if (!cfg) continue;
    const data = d.data as Record<string, string>;
    const start = data[cfg.startField] ?? "";
    const end = data[cfg.endField] ?? "";
    if (!start) continue;
    const days = Number(data.daysApplied) || businessDaysInclusive(start, end);

    const idx = months.indexOf(start.slice(0, 7));
    if (idx >= 0) absenceByMonth[idx] += days;
    if (start.slice(0, 4) === year) absenceDaysThisYear += days;
    if (start <= today && end >= today) {
      onLeaveToday.push({ name: nameOf.get(d.submitted_by) ?? "Unknown", until: end });
    }
  }

  // Productivity signal we actually hold: requests filed in the last 90 days.
  const since = Date.now() - 90 * 86_400_000;
  const submissions = new Map<string, number>();
  for (const d of documents) {
    if (Date.parse(d.created_at) < since) continue;
    submissions.set(d.submitted_by, (submissions.get(d.submitted_by) ?? 0) + 1);
  }

  return {
    headcount: profiles?.length ?? 0,
    byRole: [...roleCounts.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value),
    absenceByMonth,
    months,
    absenceDaysThisYear,
    topSubmitters: [...submissions.entries()]
      .map(([id, value]) => ({ label: nameOf.get(id) ?? "Unknown", value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10),
    pendingOwnRequests: documents.filter((d) => d.status === "submitted").length,
    openTickets: (tickets ?? []).filter((t) => t.status === "open" || t.status === "in_progress")
      .length,
    staffOnLeaveToday: onLeaveToday,
  };
}

/* ------------------------------------------------------------ 5. revenue */

export interface RevenueKpi {
  currency: string;
  months: string[];
  invoiced: number[];
  collected: number[];
  disbursed: number[];
  /** Invoiced minus disbursed, per month. Negative where spend exceeded billing. */
  margin: number[];
  totals: { invoiced: number; collected: number; disbursed: number };
  otherCurrencies: string[];
}

export async function getRevenueKpi(
  currencyWanted?: string,
  docs?: DocRow[],
): Promise<RevenueKpi> {
  const money = (docs ?? (await allDocuments()))
    .filter((d) => (MONEY_DOC_TYPES as readonly string[]).includes(d.doc_type))
    .map(toMoneyDoc)
    .filter((d) => d.status === "approved" && d.currency);

  const counts = new Map<string, number>();
  for (const d of money) counts.set(d.currency, (counts.get(d.currency) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const currency = currencyWanted && counts.has(currencyWanted) ? currencyWanted : ranked[0] ?? "GHS";

  const months = monthKeys(12);
  const zero = () => months.map(() => 0);
  const invoiced = zero();
  const collected = zero();
  const disbursed = zero();

  for (const d of money) {
    if (d.currency !== currency) continue;
    const created = months.indexOf(d.createdAt.slice(0, 7));
    if (moneyCategory(d.docType) === "receivable") {
      if (created >= 0) invoiced[created] += d.amount;
      // Part payments count too, placed in the month of the latest payment.
      if (d.collected > 0 && d.paidAt) {
        const paid = months.indexOf(d.paidAt.slice(0, 7));
        if (paid >= 0) collected[paid] += d.collected;
      }
    } else if (created >= 0) {
      disbursed[created] += d.amount;
    }
  }

  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  return {
    currency,
    months,
    invoiced,
    collected,
    disbursed,
    margin: months.map((_, i) => invoiced[i] - disbursed[i]),
    totals: { invoiced: sum(invoiced), collected: sum(collected), disbursed: sum(disbursed) },
    otherCurrencies: ranked.filter((c) => c !== currency),
  };
}

/* --------------------------------------------------- 6. management issues */

export interface OpenMatter {
  kind: "approval" | "case" | "ticket" | "enquiry";
  label: string;
  detail: string;
  ageDays: number;
  href: string;
}

export interface IssuesKpi {
  matters: OpenMatter[];
  counts: Record<OpenMatter["kind"], number>;
  total: number;
  /** Matters older than this many days are called out as stalled. */
  stalledAfterDays: number;
  stalled: number;
}

const STALLED_AFTER_DAYS = 7;

export async function getIssuesKpi(
  docs?: DocRow[],
  cases?: CaseRow[],
): Promise<IssuesKpi> {
  const db = createSupabaseAdminClient();
  const documents = docs ?? (await allDocuments());
  const caseRows = cases ?? (await listCases());

  const [{ data: tickets }, { data: enquiries }] = await Promise.all([
    db
      .from("support_tickets")
      .select("id, ticket_number, subject, status, created_at")
      .in("status", ["open", "in_progress"]),
    db
      .from("contact_submissions")
      .select("id, name, service_interest, created_at")
      .eq("status", "new"),
  ]);

  const matters: OpenMatter[] = [];

  for (const d of documents) {
    if (d.status !== "submitted") continue;
    const type = d.doc_type as DocType;
    matters.push({
      kind: "approval",
      label: d.doc_number,
      detail: `${DOC_CONFIG[type]?.title ?? type} awaiting sign-off`,
      ageDays: daysBetween(d.created_at),
      href: `/admin/ops/${d.id}`,
    });
  }

  for (const c of caseRows) {
    if (caseBucket(c) !== "overdue") continue;
    matters.push({
      kind: "case",
      label: c.caseNumber,
      detail: `${c.title} is ${daysOverdue(c)} day(s) past its due date`,
      ageDays: daysOverdue(c),
      href: `/admin/cases/${c.id}`,
    });
  }

  for (const t of tickets ?? []) {
    matters.push({
      kind: "ticket",
      label: t.ticket_number,
      detail: t.subject,
      ageDays: daysBetween(t.created_at),
      href: `/admin/support/${t.id}`,
    });
  }

  for (const e of enquiries ?? []) {
    matters.push({
      kind: "enquiry",
      label: e.name,
      detail: e.service_interest ? `Enquiry about ${e.service_interest}` : "Website enquiry",
      ageDays: daysBetween(e.created_at),
      href: "/admin/inbox",
    });
  }

  const counts = { approval: 0, case: 0, ticket: 0, enquiry: 0 };
  for (const m of matters) counts[m.kind] += 1;

  return {
    matters: matters.sort((a, b) => b.ageDays - a.ageDays),
    counts,
    total: matters.length,
    stalledAfterDays: STALLED_AFTER_DAYS,
    stalled: matters.filter((m) => m.ageDays > STALLED_AFTER_DAYS).length,
  };
}

/* ------------------------------------------------------- the tile summary */

export interface DashboardSummary {
  cash: CashKpi;
  receivables: ReceivablesKpi;
  cases: CasesKpi;
  hr: HrKpi;
  revenue: RevenueKpi;
  issues: IssuesKpi;
}

/**
 * Everything the six tiles need, loading the documents and the case register
 * once and sharing them across the readers.
 */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [documents, cases] = await Promise.all([allDocuments(), listCases()]);
  const [cash, receivables, caseKpi, hr, revenue, issues] = await Promise.all([
    getCashKpi(),
    getReceivablesKpi(documents),
    getCasesKpi(cases),
    getHrKpi(documents),
    getRevenueKpi(undefined, documents),
    getIssuesKpi(documents, cases),
  ]);
  return { cash, receivables, cases: caseKpi, hr, revenue, issues };
}
