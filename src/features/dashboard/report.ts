import "server-only";
import { CASE_BUCKET_LABELS, daysOverdue } from "@/features/cases/config";
import { cashTrend } from "@/features/cash/queries";
import { formatMoney } from "@/features/ops/config";
import {
  getCasesKpi,
  getCashKpi,
  getHrKpi,
  getIssuesKpi,
  getReceivablesKpi,
  getRevenueKpi,
  monthLabel,
} from "./queries";

export const KPI_METRICS = [
  "cash",
  "receivables",
  "cases",
  "hr",
  "revenue",
  "issues",
] as const;

export type KpiMetric = (typeof KPI_METRICS)[number];

export function isKpiMetric(v: string): v is KpiMetric {
  return (KPI_METRICS as readonly string[]).includes(v);
}

export const EXPORT_FORMATS = ["pdf", "docx", "xlsx"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export function isExportFormat(v: string): v is ExportFormat {
  return (EXPORT_FORMATS as readonly string[]).includes(v);
}

export interface ReportTable {
  heading: string;
  note?: string;
  columns: string[];
  /** Cells are pre-formatted strings so every format shows the same figures. */
  rows: string[][];
}

export interface KpiReport {
  metric: KpiMetric;
  title: string;
  intro: string;
  generatedAt: string;
  stats: Array<{ label: string; value: string; hint?: string }>;
  tables: ReportTable[];
  /** Caveats that belong with the numbers wherever they are read. */
  notes: string[];
}

const today = () => new Date().toISOString().slice(0, 10);
const n = (v: number) => String(Math.round(v));

/* ------------------------------------------------------------------ cash */

async function cashReport(): Promise<KpiReport> {
  const { totals, accounts, empty } = await getCashKpi();
  const primary = totals[0];
  const trend = primary ? await cashTrend(primary.currency, 12) : [];

  return {
    metric: "cash",
    title: "Cash position",
    intro:
      "Available bank balances as recorded by Finance. Each account holds one currency and currencies are never combined.",
    generatedAt: today(),
    stats: totals.map((t) => ({
      label: `Available ${t.currency}`,
      value: formatMoney(t.total, t.currency),
      hint: `${t.accounts} account(s), oldest reading ${t.oldestAsOf}`,
    })),
    tables: [
      {
        heading: "Balance by account",
        columns: ["Account", "Bank", "Country", "Currency", "Latest balance", "As of"],
        rows: accounts.map((a) => [
          a.name,
          a.bank,
          a.country,
          a.currency,
          a.balance === null ? "Not recorded" : formatMoney(a.balance, a.currency),
          a.asOf ?? "-",
        ]),
      },
      {
        heading: `Position over time (${primary?.currency ?? ""})`,
        note: "Each date sums the most recent balance held by every account up to that date.",
        columns: ["Date", "Total"],
        rows: trend.map((p) => [p.asOf, formatMoney(p.total, primary?.currency ?? "GHS")]),
      },
    ],
    notes: empty
      ? ["No bank balance has been recorded yet, so this measure is empty."]
      : accounts.some((a) => a.balance === null)
        ? [
            `${accounts.filter((a) => a.balance === null).length} account(s) have no balance recorded and are left out of the totals.`,
          ]
        : [],
  };
}

/* ----------------------------------------------------------- receivables */

async function receivablesReport(): Promise<KpiReport> {
  const kpi = await getReceivablesKpi();
  const outstanding = kpi.outstanding[0];
  const overdue = kpi.overdue[0];

  return {
    metric: "receivables",
    title: "Receivables",
    intro:
      "Approved invoices that are not yet settled in full. Part payments are deducted, so the outstanding figure is what is still owed. Ageing is measured against each invoice's payment due date.",
    generatedAt: today(),
    stats: [
      {
        label: "Outstanding",
        value: outstanding ? formatMoney(outstanding.amount, outstanding.currency) : "0",
        hint: `${outstanding?.count ?? 0} invoice(s)`,
      },
      {
        label: "Past due",
        value: overdue ? formatMoney(overdue.amount, overdue.currency) : "0",
        hint: `${overdue?.count ?? 0} invoice(s)`,
      },
      {
        label: "Collected this year",
        value: kpi.collectedThisYear[0]
          ? formatMoney(kpi.collectedThisYear[0].amount, kpi.collectedThisYear[0].currency)
          : "0",
        hint: "Payments recorded in Accounting",
      },
    ],
    tables: [
      {
        heading: `Ageing of outstanding invoices (${kpi.currency})`,
        columns: ["Ageing band", "Invoices", "Amount"],
        rows: kpi.ageing.map((a) => [a.label, n(a.count), formatMoney(a.amount, kpi.currency)]),
      },
      {
        heading: "Open invoices",
        columns: ["Invoice", "Client", "Invoiced", "Received", "Outstanding", "Due", "Age"],
        rows: kpi.rows.map((r) => [
          r.docNumber,
          r.client,
          formatMoney(r.total, r.currency),
          formatMoney(r.received, r.currency),
          formatMoney(r.amount, r.currency),
          r.dueDate ?? "-",
          r.daysLate > 0 ? `${r.daysLate} day(s) late` : "Not yet due",
        ]),
      },
    ],
    notes:
      kpi.rows.length === 0
        ? ["Nothing is outstanding: every approved invoice has been settled in full."]
        : [],
  };
}

/* ----------------------------------------------------------------- cases */

async function casesReport(): Promise<KpiReport> {
  const kpi = await getCasesKpi();

  return {
    metric: "cases",
    title: "Investigations",
    intro:
      "Case status across the register. A case still open past its due date counts as overdue rather than by its stored status.",
    generatedAt: today(),
    stats: [
      { label: "Open cases", value: n(kpi.open), hint: "Not yet completed" },
      { label: "Overdue", value: n(kpi.buckets.overdue), hint: "Past the due date" },
      { label: "Completed", value: n(kpi.buckets.completed), hint: "All time" },
      {
        label: "Median turnaround",
        value: kpi.medianTurnaround === null ? "No data" : `${kpi.medianTurnaround} days`,
        hint: "Opened to completed",
      },
    ],
    tables: [
      {
        heading: "Case status",
        columns: ["Status", "Cases"],
        rows: (Object.keys(kpi.buckets) as Array<keyof typeof kpi.buckets>).map((k) => [
          CASE_BUCKET_LABELS[k],
          n(kpi.buckets[k]),
        ]),
      },
      {
        heading: "Open cases per officer",
        columns: ["Officer", "Open cases"],
        rows: kpi.byOfficer.map((o) => [o.label, n(o.value)]),
      },
      {
        heading: "Cases by type",
        columns: ["Case type", "Cases"],
        rows: kpi.byType.map((t) => [t.label, n(t.value)]),
      },
      {
        heading: "Opened and completed by month",
        columns: ["Month", "Opened", "Completed"],
        rows: kpi.months.map((m, i) => [
          monthLabel(m),
          n(kpi.openedByMonth[i]),
          n(kpi.completedByMonth[i]),
        ]),
      },
      {
        heading: "Overdue cases",
        columns: ["Case", "Title", "Client", "Officer", "Due", "Late by"],
        rows: kpi.overdueCases.map((c) => [
          c.caseNumber,
          c.title,
          c.clientName,
          c.assignedToName ?? "Unassigned",
          c.dueOn ?? "-",
          `${daysOverdue(c)} days`,
        ]),
      },
    ],
    notes: kpi.total === 0 ? ["The case register is empty."] : [],
  };
}

/* -------------------------------------------------------------------- hr */

async function hrReport(): Promise<KpiReport> {
  const kpi = await getHrKpi();

  return {
    metric: "hr",
    title: "Human resources",
    intro:
      "Staff performance from the records the workspace holds: approved absence, request throughput and staff support issues.",
    generatedAt: today(),
    stats: [
      { label: "Headcount", value: n(kpi.headcount), hint: "Workspace accounts" },
      {
        label: "Absence days this year",
        value: n(kpi.absenceDaysThisYear),
        hint: "Approved, business days",
      },
      { label: "Away today", value: n(kpi.staffOnLeaveToday.length) },
      { label: "Open support issues", value: n(kpi.openTickets) },
    ],
    tables: [
      {
        heading: "Approved absence by month",
        note: "Business days, counted against the month the absence starts.",
        columns: ["Month", "Absence days"],
        rows: kpi.months.map((m, i) => [monthLabel(m), n(kpi.absenceByMonth[i])]),
      },
      {
        heading: "Requests filed in the last 90 days",
        columns: ["Staff member", "Requests"],
        rows: kpi.topSubmitters.map((s) => [s.label, n(s.value)]),
      },
      {
        heading: "Roles held",
        note: "A user can hold more than one role.",
        columns: ["Role", "Users"],
        rows: kpi.byRole.map((r) => [r.label, n(r.value)]),
      },
      {
        heading: "Away today",
        columns: ["Staff member", "Back after"],
        rows: kpi.staffOnLeaveToday.map((s) => [s.name, s.until]),
      },
    ],
    notes: [
      "Attendance here means approved absence. The workspace holds no clock-in records, so time on site is not measured and is not estimated.",
    ],
  };
}

/* --------------------------------------------------------------- revenue */

async function revenueReport(currency?: string): Promise<KpiReport> {
  const kpi = await getRevenueKpi(currency);
  const money = (v: number) => formatMoney(v, kpi.currency);

  return {
    metric: "revenue",
    title: `Revenue (${kpi.currency})`,
    intro:
      "Monthly performance in one currency: what was invoiced, what was collected against those invoices, and what was disbursed over the same months.",
    generatedAt: today(),
    stats: [
      { label: "Invoiced, 12 months", value: money(kpi.totals.invoiced) },
      { label: "Collected, 12 months", value: money(kpi.totals.collected) },
      { label: "Disbursed, 12 months", value: money(kpi.totals.disbursed) },
      {
        label: "Invoiced less disbursed",
        value: money(kpi.totals.invoiced - kpi.totals.disbursed),
        hint: "Cash basis, not audited profit",
      },
    ],
    tables: [
      {
        heading: "By month",
        columns: ["Month", "Invoiced", "Collected", "Disbursed", "Invoiced less disbursed"],
        rows: kpi.months.map((m, i) => [
          monthLabel(m),
          money(kpi.invoiced[i]),
          money(kpi.collected[i]),
          money(kpi.disbursed[i]),
          money(kpi.margin[i]),
        ]),
      },
    ],
    notes: [
      "Approved documents only. Invoices sit in the month they were raised; a payment sits in the month it was received, part payments included.",
      "Invoiced less disbursed is a cash-basis margin. Payroll, tax and overheads are not held in this workspace, so it is not audited profit.",
      ...(kpi.otherCurrencies.length > 0
        ? [`Other currencies recorded: ${kpi.otherCurrencies.join(", ")}. Currencies are never combined.`]
        : []),
    ],
  };
}

/* ---------------------------------------------------------------- issues */

const KIND_LABELS = {
  approval: "Awaiting sign-off",
  case: "Overdue case",
  ticket: "Support issue",
  enquiry: "Unread enquiry",
} as const;

async function issuesReport(): Promise<KpiReport> {
  const kpi = await getIssuesKpi();

  return {
    metric: "issues",
    title: "Management issues",
    intro:
      "Open matters waiting on a decision: requests awaiting sign-off, cases past their due date, unresolved staff support issues and unread website enquiries.",
    generatedAt: today(),
    stats: [
      { label: "Open matters", value: n(kpi.total) },
      {
        label: `Waiting over ${kpi.stalledAfterDays} days`,
        value: n(kpi.stalled),
        hint: "Stalled and worth chasing",
      },
      {
        label: "Oldest",
        value: `${kpi.matters[0]?.ageDays ?? 0} days`,
        hint: kpi.matters[0]?.label ?? "",
      },
    ],
    tables: [
      {
        heading: "Where the matters sit",
        columns: ["Source", "Open"],
        rows: (Object.keys(KIND_LABELS) as Array<keyof typeof KIND_LABELS>).map((k) => [
          KIND_LABELS[k],
          n(kpi.counts[k]),
        ]),
      },
      {
        heading: "Open matters, oldest first",
        columns: ["Reference", "Source", "Detail", "Waiting"],
        rows: kpi.matters.map((m) => [
          m.label,
          KIND_LABELS[m.kind],
          m.detail,
          `${m.ageDays} day(s)`,
        ]),
      },
    ],
    notes: kpi.total === 0 ? ["Nothing is outstanding."] : [],
  };
}

/** The report behind a KPI screen, in the shape every export format renders. */
export async function buildReport(
  metric: KpiMetric,
  options: { currency?: string } = {},
): Promise<KpiReport> {
  switch (metric) {
    case "cash":
      return cashReport();
    case "receivables":
      return receivablesReport();
    case "cases":
      return casesReport();
    case "hr":
      return hrReport();
    case "revenue":
      return revenueReport(options.currency);
    case "issues":
      return issuesReport();
  }
}
