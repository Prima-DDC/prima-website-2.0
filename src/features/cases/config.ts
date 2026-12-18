/**
 * The investigations register that the CEO dashboard reports on.
 *
 * "Overdue" is deliberately not one of the stored statuses: it is a reading of
 * due_on against today, so a case can never be left sitting in a stale overdue
 * state that nobody cleared.
 */

export const CASE_STATUSES = ["assigned", "ongoing", "on_hold", "completed"] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  assigned: "Assigned",
  ongoing: "Ongoing",
  on_hold: "On hold",
  completed: "Completed",
};

export const CASE_PRIORITIES = ["low", "normal", "high"] as const;
export type CasePriority = (typeof CASE_PRIORITIES)[number];

export const CASE_PRIORITY_LABELS: Record<CasePriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
};

/** The firm's casework lines, matching the practice areas on the public site. */
export const CASE_TYPES = [
  "Corporate Intelligence & Due Diligence",
  "Investigations, Fraud & Risk",
  "Forensic Services",
  "Intelligence & Risk Advisory",
  "Insurance Sector Solutions",
  "Other",
] as const;

/**
 * Which system a case belongs to.
 *
 * "website" cases are opened and edited here. "iims" cases are investigations
 * run in the PDDC IIMS and mirrored into this register by the bridge, so the
 * CEO dashboard counts the firm's whole caseload rather than half of it. A
 * mirrored case is read-only here: the database refuses to change it, and the
 * screens say where it is edited instead.
 */
export type CaseSource = "website" | "iims";

export interface CaseRow {
  id: string;
  caseNumber: string;
  title: string;
  clientName: string;
  caseType: string;
  status: CaseStatus;
  priority: CasePriority;
  assignedToId: string | null;
  assignedToName: string | null;
  openedOn: string;
  dueOn: string | null;
  completedOn: string | null;
  summary: string | null;
  createdAt: string;
  source: CaseSource;
  /** The IIMS case this mirrors, for deep links. Null for website cases. */
  iimsCaseId: string | null;
  /** The PDDC reference, for example PDDC-2026-000114. */
  iimsCaseRef: string | null;
  /** The real IIMS lifecycle stage, which is finer than the four statuses. */
  iimsStage: string | null;
  iimsClassification: string | null;
  /**
   * The IIMS case is classified above Confidential, so its title and client
   * did not cross. It is counted here, not described here.
   */
  detailWithheld: boolean;
  syncedAt: string | null;
}

/** A case run in the IIMS and mirrored here. It cannot be edited on this side. */
export function isMirrored(c: Pick<CaseRow, "source">): boolean {
  return c.source === "iims";
}

export const CASE_SOURCE_LABELS: Record<CaseSource, string> = {
  website: "This register",
  iims: "PDDC IIMS",
};

/**
 * A link to the case in the IIMS, when one is configured.
 *
 * The IIMS runs on its own domain, so the base URL is configuration rather
 * than something this app can derive. Without it the register still works; it
 * simply does not offer the link.
 */
export function iimsCaseUrl(c: Pick<CaseRow, "iimsCaseId">): string | null {
  const base = process.env.NEXT_PUBLIC_IIMS_URL?.replace(/\/$/, "");
  if (!base || !c.iimsCaseId) return null;
  return `${base}/cases/${c.iimsCaseId}`;
}

/** A case still open past its due date. Completed cases are never overdue. */
export function isOverdue(c: Pick<CaseRow, "status" | "dueOn">, today = new Date()): boolean {
  if (c.status === "completed" || !c.dueOn) return false;
  return c.dueOn < today.toISOString().slice(0, 10);
}

/** Whole days a case is past due; 0 when it is not overdue. */
export function daysOverdue(c: Pick<CaseRow, "status" | "dueOn">, today = new Date()): number {
  if (!isOverdue(c, today) || !c.dueOn) return 0;
  const due = Date.parse(`${c.dueOn}T00:00:00Z`);
  const now = Date.parse(`${today.toISOString().slice(0, 10)}T00:00:00Z`);
  return Math.round((now - due) / 86_400_000);
}

/** Days from opening to completion, for cases that are finished. */
export function turnaroundDays(c: Pick<CaseRow, "openedOn" | "completedOn">): number | null {
  if (!c.completedOn) return null;
  const days = Math.round(
    (Date.parse(`${c.completedOn}T00:00:00Z`) - Date.parse(`${c.openedOn}T00:00:00Z`)) /
      86_400_000,
  );
  return days < 0 ? null : days;
}

/**
 * The four buckets the dashboard reports. Overdue wins over the stored status,
 * because an overdue case is the one a reader needs to see first.
 */
export type CaseBucket = "assigned" | "ongoing" | "completed" | "overdue";

export function caseBucket(c: Pick<CaseRow, "status" | "dueOn">, today = new Date()): CaseBucket {
  if (isOverdue(c, today)) return "overdue";
  if (c.status === "completed") return "completed";
  if (c.status === "assigned") return "assigned";
  return "ongoing"; // ongoing and on_hold are both work in progress
}

export const CASE_BUCKET_LABELS: Record<CaseBucket, string> = {
  assigned: "Assigned",
  ongoing: "Ongoing",
  completed: "Completed",
  overdue: "Overdue",
};

/**
 * The task statuses and priorities the PDDC IIMS uses, spelled for a reader.
 *
 * The mirror carries the IIMS's own values rather than mapping them to
 * something coarser, because a task has no four-state summary worth inventing
 * and "Blocked" is exactly the word an officer needs to see. Anything not
 * listed is shown as it arrives, so a new IIMS status reads sensibly here
 * before anybody gets round to naming it.
 */
export const TASK_STATUS_LABELS: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const TASK_PRIORITY_LABELS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export function taskStatusLabel(status: string): string {
  return TASK_STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

export function taskPriorityLabel(priority: string): string {
  return TASK_PRIORITY_LABELS[priority] ?? priority;
}

/** A task nobody has finished and whose due date has passed. */
export function isTaskOverdue(
  t: { status: string; dueOn: string | null },
  today = new Date(),
): boolean {
  if (!t.dueOn || t.status === "completed" || t.status === "cancelled") return false;
  return t.dueOn < today.toISOString().slice(0, 10);
}
