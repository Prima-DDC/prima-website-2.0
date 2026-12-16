import { z } from "zod";
import { attachmentsSchema } from "./attachments";

export const DOC_TYPES = [
  "honour_certificate",
  "fund_request",
  "petty_cash",
  "expense_form",
  "leave_form",
  "excuse_duty",
  "invoice",
] as const;

export type DocType = (typeof DOC_TYPES)[number];
export type DocStatus = "draft" | "submitted" | "approved" | "rejected";

/** One step of the admin-configurable sequential sign-off chain. */
export interface ApprovalStage {
  role: string;
  label: string;
  sort: number;
}

export interface ApprovalRow {
  stage: string;
  status: "approved" | "rejected";
  comment: string | null;
  created_at: string;
  approverName: string;
}

/** The first configured stage without an approval; null when complete. */
export function nextStage(
  approvals: Array<{ stage: string; status: string }>,
  stages: ApprovalStage[],
): ApprovalStage | null {
  for (const stage of stages) {
    if (!approvals.some((a) => a.stage === stage.role && a.status === "approved")) {
      return stage;
    }
  }
  return null;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "date" | "select";
  options?: string[];
  required?: boolean;
}

export interface LineItemsConfig {
  name: string;
  label: string;
  columns: Array<{ name: string; label: string; type: "text" | "number" | "date" }>;
}

/**
 * Marks a doc type as counting against a staff member's annual leave balance.
 * `startField`/`endField` are the two date fields whose inclusive span is the
 * number of days applied for (leave and excuse duty both use this).
 */
export interface LeaveBalanceConfig {
  startField: string;
  endField: string;
}

export interface DocTypeConfig {
  title: string;
  description: string;
  icon: string;
  fields: FieldConfig[];
  lineItems?: LineItemsConfig;
  leaveBalance?: LeaveBalanceConfig;
  /** Whether supporting files may be attached (receipts, invoices, quotations). */
  attachments?: boolean;
  schema: z.ZodType;
}

const money = z.coerce.number().positive().max(1_000_000_000);
const CURRENCIES = ["GHS", "RWF", "USD", "EUR"];

/** Leave types (the original six plus vacation, bereavement, study leave). */
export const LEAVE_TYPES = [
  "Annual",
  "Sick",
  "Maternity/Paternity",
  "Compassionate",
  "Unpaid",
  "Other",
  "Vacation",
  "Bereavement",
  "Study Leave",
] as const;

/** True for Monday to Friday. Dates are plain ISO days, so UTC is exact. */
export function isBusinessDay(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const day = new Date(Date.parse(date)).getUTCDay();
  return day !== 0 && day !== 6;
}

/**
 * Business days in a range, both ends included. Saturdays and Sundays are not
 * working days, so they never count towards an absence or the leave balance.
 */
export function businessDaysInclusive(start: string, end: string): number {
  if (!isBusinessDay(start) || !isBusinessDay(end)) return 0;
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (to < from) return 0;
  let days = 0;
  for (let t = from; t <= to; t += 86_400_000) {
    if (new Date(t).getUTCDay() % 6 !== 0) days += 1;
  }
  return days;
}

export const DOC_CONFIG: Record<DocType, DocTypeConfig> = {
  honour_certificate: {
    title: "Honour Certificate",
    description:
      "Account for money spent without obtainable receipts by listing each expenditure.",
    icon: "Award",
    attachments: true,
    fields: [
      { name: "purpose", label: "Purpose / case", type: "text", required: true },
      { name: "date", label: "Date of expenditure", type: "date", required: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES, required: true },
      { name: "notes", label: "Additional notes (optional)", type: "textarea" },
    ],
    lineItems: {
      name: "items",
      label: "Expenditure items (no receipt obtainable)",
      columns: [
        { name: "description", label: "Expenditure item", type: "text" },
        { name: "amount", label: "Amount", type: "number" },
      ],
    },
    schema: z.object({
      attachments: attachmentsSchema,
      purpose: z.string().trim().min(3).max(300),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      currency: z.enum(CURRENCIES as [string, ...string[]]),
      notes: z.string().trim().max(2000).optional().or(z.literal("")),
      items: z
        .array(
          z.object({
            description: z.string().trim().min(1).max(300),
            amount: money,
          }),
        )
        .min(1)
        .max(50),
    }),
  },
  fund_request: {
    title: "Fund Request",
    description: "Request funds for an engagement, purchase, or activity.",
    icon: "Wallet",
    attachments: true,
    fields: [
      { name: "purpose", label: "Purpose of funds", type: "text", required: true },
      { name: "amount", label: "Amount", type: "number", required: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES, required: true },
      { name: "neededBy", label: "Needed by", type: "date", required: true },
      { name: "details", label: "Details / breakdown", type: "textarea", required: true },
    ],
    schema: z.object({
      purpose: z.string().trim().min(3).max(300),
      amount: money,
      currency: z.enum(CURRENCIES as [string, ...string[]]),
      neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      details: z.string().trim().min(5).max(5000),
      attachments: attachmentsSchema,
    }),
  },
  petty_cash: {
    title: "Petty Cash Request",
    description: "Request petty cash for minor day-to-day expenses.",
    icon: "Coins",
    attachments: true,
    fields: [
      { name: "purpose", label: "Purpose", type: "text", required: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES, required: true },
      { name: "notes", label: "Notes (optional)", type: "textarea" },
    ],
    lineItems: {
      name: "items",
      label: "Petty cash items",
      columns: [
        { name: "description", label: "Description", type: "text" },
        { name: "amount", label: "Amount", type: "number" },
      ],
    },
    schema: z.object({
      purpose: z.string().trim().min(3).max(300),
      currency: z.enum(CURRENCIES as [string, ...string[]]),
      attachments: attachmentsSchema,
      notes: z.string().trim().max(2000).optional().or(z.literal("")),
      items: z
        .array(
          z.object({
            description: z.string().trim().min(1).max(300),
            amount: money,
          }),
        )
        .min(1)
        .max(50),
    }),
  },
  expense_form: {
    title: "Field Expenses Form",
    description: "Submit expenses for reimbursement with line items.",
    icon: "Receipt",
    attachments: true,
    fields: [
      { name: "title", label: "Expense summary", type: "text", required: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES, required: true },
      { name: "notes", label: "Notes (optional)", type: "textarea" },
    ],
    lineItems: {
      name: "items",
      label: "Expense items",
      columns: [
        { name: "date", label: "Date", type: "date" },
        { name: "description", label: "Description", type: "text" },
        { name: "amount", label: "Amount", type: "number" },
      ],
    },
    schema: z.object({
      title: z.string().trim().min(3).max(300),
      currency: z.enum(CURRENCIES as [string, ...string[]]),
      notes: z.string().trim().max(2000).optional().or(z.literal("")),
      items: z
        .array(
          z.object({
            date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            description: z.string().trim().min(1).max(300),
            amount: money,
          }),
        )
        .min(1)
        .max(50),
      attachments: attachmentsSchema,
    }),
  },
  leave_form: {
    title: "Leave Form",
    description: "Request annual, sick, or other leave.",
    icon: "CalendarDays",
    leaveBalance: { startField: "startDate", endField: "endDate" },
    fields: [
      {
        name: "leaveType",
        label: "Type of leave",
        type: "select",
        options: [...LEAVE_TYPES],
        required: true,
      },
      { name: "startDate", label: "First day of leave", type: "date", required: true },
      { name: "endDate", label: "Last day of leave", type: "date", required: true },
      { name: "resumptionDate", label: "Resumption date", type: "date", required: true },
      { name: "emergencyContact", label: "Emergency contact", type: "text", required: true },
      { name: "reason", label: "Reason / handover notes", type: "textarea", required: true },
    ],
    schema: z
      .object({
        leaveType: z.enum(LEAVE_TYPES),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        resumptionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        emergencyContact: z.string().trim().min(3).max(200),
        reason: z.string().trim().min(3).max(2000),
      })
      .refine((v) => v.endDate >= v.startDate, {
        message: "End date must be on or after the start date",
        path: ["endDate"],
      })
      .refine((v) => isBusinessDay(v.startDate), {
        message: "Leave must start on a business day",
        path: ["startDate"],
      })
      .refine((v) => isBusinessDay(v.endDate), {
        message: "Leave must end on a business day",
        path: ["endDate"],
      })
      .refine((v) => v.resumptionDate > v.endDate, {
        message: "Resumption date must be after the last day of leave",
        path: ["resumptionDate"],
      })
      .refine((v) => isBusinessDay(v.resumptionDate), {
        message: "Resumption date must be a business day",
        path: ["resumptionDate"],
      }),
  },
  excuse_duty: {
    title: "Excuse Duty Form",
    description: "Account for an absence from duty and its coverage.",
    icon: "CalendarX2",
    attachments: true,
    leaveBalance: { startField: "dateOfAbsence", endField: "endDate" },
    fields: [
      { name: "dateOfAbsence", label: "First day of absence", type: "date", required: true },
      { name: "endDate", label: "Last day of absence", type: "date", required: true },
      { name: "resumptionDate", label: "Resumption date", type: "date", required: true },
      { name: "reason", label: "Reason for absence", type: "textarea", required: true },
      { name: "workCoverage", label: "Work coverage plan", type: "textarea", required: true },
      { name: "contactDuringAbsence", label: "Contact during absence", type: "text", required: true },
    ],
    schema: z
      .object({
        dateOfAbsence: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        resumptionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        reason: z.string().trim().min(3).max(2000),
        workCoverage: z.string().trim().min(3).max(2000),
        contactDuringAbsence: z.string().trim().min(3).max(200),
        attachments: attachmentsSchema,
      })
      .refine((v) => v.endDate >= v.dateOfAbsence, {
        message: "Last day must be on or after the first day of absence",
        path: ["endDate"],
      })
      .refine((v) => isBusinessDay(v.dateOfAbsence), {
        message: "The absence must start on a business day",
        path: ["dateOfAbsence"],
      })
      .refine((v) => isBusinessDay(v.endDate), {
        message: "The absence must end on a business day",
        path: ["endDate"],
      })
      .refine((v) => v.resumptionDate > v.endDate, {
        message: "Resumption date must be after the last day of absence",
        path: ["resumptionDate"],
      })
      .refine((v) => isBusinessDay(v.resumptionDate), {
        message: "Resumption date must be a business day",
        path: ["resumptionDate"],
      }),
  },
  invoice: {
    title: "Invoice",
    description: "Issue a client invoice with line items and totals.",
    icon: "FileText",
    attachments: true,
    fields: [
      { name: "clientName", label: "Client name", type: "text", required: true },
      { name: "clientAddress", label: "Client address", type: "textarea", required: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES, required: true },
      { name: "dueDate", label: "Payment due date", type: "date", required: true },
      { name: "notes", label: "Payment terms / notes (optional)", type: "textarea" },
    ],
    lineItems: {
      name: "items",
      label: "Invoice items",
      columns: [
        { name: "description", label: "Description", type: "text" },
        { name: "quantity", label: "Qty", type: "number" },
        { name: "unitPrice", label: "Unit price", type: "number" },
      ],
    },
    schema: z.object({
      clientName: z.string().trim().min(2).max(300),
      clientAddress: z.string().trim().min(3).max(1000),
      currency: z.enum(CURRENCIES as [string, ...string[]]),
      attachments: attachmentsSchema,
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      notes: z.string().trim().max(2000).optional().or(z.literal("")),
      items: z
        .array(
          z.object({
            description: z.string().trim().min(1).max(300),
            quantity: z.coerce.number().positive().max(100000),
            unitPrice: money,
          }),
        )
        .min(1)
        .max(100),
    }),
  },
};

/**
 * Free-text search values for a document payload: every configured field value
 * plus the text columns of its line items. Lets a search match a purpose, case,
 * expense summary, client name, reason, or an individual item description.
 */
export function docSearchValues(
  docType: DocType,
  data: Record<string, unknown>,
): string[] {
  const config = DOC_CONFIG[docType];
  if (!config) return [];
  const values = config.fields.map((f) => String(data[f.name] ?? ""));
  const lineItems = config.lineItems;
  if (lineItems) {
    const rows = (data[lineItems.name] as Array<Record<string, unknown>>) ?? [];
    for (const row of rows) {
      for (const col of lineItems.columns) {
        if (col.type === "text") values.push(String(row[col.name] ?? ""));
      }
    }
  }
  return values;
}

export function docTypeFromSlug(slug: string): DocType | null {
  const type = slug.replace(/-/g, "_");
  return (DOC_TYPES as readonly string[]).includes(type) ? (type as DocType) : null;
}

export function slugFromDocType(type: DocType): string {
  return type.replace(/_/g, "-");
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    currencyDisplay: "code",
  }).format(amount);
}

export function documentTotal(docType: DocType, data: Record<string, unknown>): number | null {
  if (
    docType === "expense_form" ||
    docType === "honour_certificate" ||
    docType === "petty_cash"
  ) {
    const items = (data.items ?? []) as Array<{ amount: number }>;
    return items.reduce((sum, item) => sum + item.amount, 0);
  }
  if (docType === "invoice") {
    const items = (data.items ?? []) as Array<{ quantity: number; unitPrice: number }>;
    return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  }
  if (docType === "fund_request") return data.amount as number;
  return null;
}

/** Document types that carry a monetary amount (used by accounting). */
export const MONEY_DOC_TYPES = DOC_TYPES.filter((t) =>
  DOC_CONFIG[t].fields.some((f) => f.name === "currency"),
);

/**
 * Accounting direction of a money document: invoices are receivable (money in),
 * every other money document is a payable disbursement (money out).
 */
export function moneyCategory(docType: DocType): "receivable" | "payable" {
  return docType === "invoice" ? "receivable" : "payable";
}
