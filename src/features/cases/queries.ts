import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CasePriority, CaseRow, CaseSource, CaseStatus } from "./config";

const SELECT =
  "id, case_number, title, client_name, case_type, status, priority, assigned_to, opened_on, due_on, completed_on, summary, created_at, source, iims_case_id, iims_case_ref, iims_stage, iims_classification, iims_detail_withheld, synced_at, profiles:assigned_to (full_name, first_name, last_name, email)";

type DbCase = {
  id: string;
  case_number: string;
  title: string;
  client_name: string;
  case_type: string;
  status: string;
  priority: string;
  assigned_to: string | null;
  opened_on: string;
  due_on: string | null;
  completed_on: string | null;
  summary: string | null;
  created_at: string;
  source: string;
  iims_case_id: string | null;
  iims_case_ref: string | null;
  iims_stage: string | null;
  iims_classification: string | null;
  iims_detail_withheld: boolean;
  synced_at: string | null;
  profiles: {
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    email: string;
  } | null;
};

function personName(p: DbCase["profiles"]): string | null {
  if (!p) return null;
  const joined = [p.first_name, p.last_name].filter(Boolean).join(" ");
  return p.full_name || joined || p.email;
}

function toRow(d: DbCase): CaseRow {
  return {
    id: d.id,
    caseNumber: d.case_number,
    title: d.title,
    clientName: d.client_name,
    caseType: d.case_type,
    status: d.status as CaseStatus,
    priority: d.priority as CasePriority,
    assignedToId: d.assigned_to,
    assignedToName: personName(d.profiles),
    openedOn: d.opened_on,
    dueOn: d.due_on,
    completedOn: d.completed_on,
    summary: d.summary,
    createdAt: d.created_at,
    source: d.source as CaseSource,
    iimsCaseId: d.iims_case_id,
    iimsCaseRef: d.iims_case_ref,
    iimsStage: d.iims_stage,
    iimsClassification: d.iims_classification,
    detailWithheld: d.iims_detail_withheld,
    syncedAt: d.synced_at,
  };
}

export interface CaseFilters {
  status?: string;
  assignedTo?: string;
  caseType?: string;
  q?: string;
  /** Limit to cases from one system. Omitted, the register shows both. */
  source?: string;
}

/** Every case, newest first. Admin client: callers gate on a capability. */
export async function listCases(f: CaseFilters = {}): Promise<CaseRow[]> {
  const db = createSupabaseAdminClient();
  let q = db.from("cases").select(SELECT).order("opened_on", { ascending: false }).limit(2000);
  if (f.status) q = q.eq("status", f.status);
  if (f.assignedTo) q = q.eq("assigned_to", f.assignedTo);
  if (f.caseType) q = q.eq("case_type", f.caseType);
  if (f.source) q = q.eq("source", f.source);
  if (f.q) {
    const term = `%${f.q.replace(/[%,]/g, "")}%`;
    q = q.or(
      `title.ilike.${term},client_name.ilike.${term},case_number.ilike.${term},iims_case_ref.ilike.${term}`,
    );
  }
  const { data } = await q;
  return (data as unknown as DbCase[] | null)?.map(toRow) ?? [];
}

export async function getCase(id: string): Promise<CaseRow | null> {
  const db = createSupabaseAdminClient();
  const { data } = await db.from("cases").select(SELECT).eq("id", id).maybeSingle();
  return data ? toRow(data as unknown as DbCase) : null;
}

export interface CaseOfficer {
  id: string;
  name: string;
}

/** Staff a case can be assigned to, for the picker on the case form. */
export async function listOfficers(): Promise<CaseOfficer[]> {
  const db = createSupabaseAdminClient();
  const { data } = await db
    .from("profiles")
    .select("id, full_name, first_name, last_name, email")
    .order("full_name");
  return (data ?? [])
    .map((p) => ({
      id: p.id,
      name:
        p.full_name ||
        [p.first_name, p.last_name].filter(Boolean).join(" ") ||
        p.email,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The work items on a mirrored investigation.
 *
 * Read-only on this side: public.case_tasks has a select policy and no other,
 * so the website cannot create or edit one even by mistake. Tasks are run in
 * the PDDC IIMS, which pushes them here.
 */
export interface CaseTaskRow {
  id: string;
  ref: string;
  /** Null when the case is classified above CONFIDENTIAL. */
  title: string | null;
  assignedToName: string | null;
  status: string;
  priority: string;
  dueOn: string | null;
  detailWithheld: boolean;
  /** The register case it belongs to, for a list that spans several. */
  caseNumber: string;
  iimsCaseId: string | null;
}

const TASK_SELECT =
  "iims_task_id, task_ref, title, status, priority, due_date, detail_withheld, profiles:assigned_to (full_name, first_name, last_name, email), cases:case_id (case_number, iims_case_id)";

type DbTask = {
  iims_task_id: string;
  task_ref: string;
  title: string | null;
  status: string;
  priority: string;
  due_date: string | null;
  detail_withheld: boolean;
  profiles: DbCase["profiles"];
  cases: { case_number: string; iims_case_id: string | null } | null;
};

function toTask(d: DbTask): CaseTaskRow {
  return {
    id: d.iims_task_id,
    ref: d.task_ref,
    title: d.title,
    assignedToName: personName(d.profiles),
    status: d.status,
    priority: d.priority,
    dueOn: d.due_date,
    detailWithheld: d.detail_withheld,
    caseNumber: d.cases?.case_number ?? "",
    iimsCaseId: d.cases?.iims_case_id ?? null,
  };
}

/** Tasks on one case, the ones still open first. */
export async function listCaseTasks(caseId: string): Promise<CaseTaskRow[]> {
  const db = createSupabaseAdminClient();
  const { data } = await db
    .from("case_tasks")
    .select(TASK_SELECT)
    .eq("case_id", caseId)
    .order("due_date", { ascending: true, nullsFirst: false });
  return (data as unknown as DbTask[] | null)?.map(toTask) ?? [];
}

/** Open tasks assigned to one person, for their own dashboard. */
export async function listTasksForPerson(userId: string): Promise<CaseTaskRow[]> {
  const db = createSupabaseAdminClient();
  const { data } = await db
    .from("case_tasks")
    .select(TASK_SELECT)
    .eq("assigned_to", userId)
    .not("status", "in", "(completed,cancelled)")
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(20);
  return (data as unknown as DbTask[] | null)?.map(toTask) ?? [];
}
