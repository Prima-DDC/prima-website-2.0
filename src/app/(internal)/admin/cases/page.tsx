import { FolderPlus } from "lucide-react";
import Link from "next/link";
import { requireCapability } from "@/features/capabilities/service";
import { CaseOriginBadge } from "@/features/cases/CaseOriginBadge";
import { CaseStatusPill } from "@/features/cases/CaseStatusPill";
import {
  CASE_STATUSES,
  CASE_STATUS_LABELS,
  CASE_TYPES,
  caseBucket,
  daysOverdue,
} from "@/features/cases/config";
import { listCases, listOfficers } from "@/features/cases/queries";
import { ListToolbar, filterSelectClass } from "@/features/internal/ListToolbar";

export default async function CasesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireCapability("manage_cases");
  const sp = await searchParams;
  const [cases, officers] = await Promise.all([
    listCases({
      status: sp.status,
      assignedTo: sp.officer,
      caseType: sp.type,
      q: sp.q,
      source: sp.source,
    }),
    listOfficers(),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Investigations</h1>
          <p className="mt-1 text-sm text-slate-body">
            Every case the firm is running: those opened here, and the
            investigations run in the PDDC IIMS, which this register mirrors. A
            case still open past its due date is reported as overdue.
          </p>
        </div>
        <Link
          href="/admin/cases/new"
          className="inline-flex items-center gap-2 rounded bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          <FolderPlus className="h-4 w-4" aria-hidden />
          Open a case
        </Link>
      </div>

      <ListToolbar
        action="/admin/cases"
        q={sp.q}
        placeholder="Search case number, PDDC reference, title or client"
      >
        <select name="source" defaultValue={sp.source ?? ""} className={filterSelectClass}>
          <option value="">Both systems</option>
          <option value="website">Opened here</option>
          <option value="iims">PDDC IIMS</option>
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className={filterSelectClass}>
          <option value="">All statuses</option>
          {CASE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {CASE_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select name="type" defaultValue={sp.type ?? ""} className={filterSelectClass}>
          <option value="">All case types</option>
          {CASE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select name="officer" defaultValue={sp.officer ?? ""} className={filterSelectClass}>
          <option value="">All officers</option>
          {officers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </ListToolbar>

      <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
            <tr>
              <th className="px-4 py-3 font-semibold">Case</th>
              <th className="px-4 py-3 font-semibold">Client</th>
              <th className="px-4 py-3 font-semibold">Officer</th>
              <th className="px-4 py-3 font-semibold">Opened</th>
              <th className="px-4 py-3 font-semibold">Due</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {cases.map((c) => {
              const bucket = caseBucket(c);
              const late = daysOverdue(c);
              return (
                <tr key={c.id} className="hover:bg-mist/40">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/cases/${c.id}`}
                      className="font-semibold text-navy hover:text-brand"
                    >
                      {c.caseNumber}
                    </Link>
                    <p className="text-xs text-slate-body">{c.title}</p>
                    <CaseOriginBadge c={c} />
                  </td>
                  <td className="px-4 py-3 text-slate-body">{c.clientName}</td>
                  <td className="px-4 py-3 text-slate-body">
                    {c.assignedToName ?? "Unassigned"}
                  </td>
                  <td className="px-4 py-3 text-slate-body">{c.openedOn}</td>
                  <td className="px-4 py-3 text-slate-body">
                    {c.dueOn ?? "-"}
                    {late > 0 ? (
                      <span className="block text-xs font-semibold text-red-700">
                        {late} day{late === 1 ? "" : "s"} late
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <CaseStatusPill bucket={bucket} />
                    {c.iimsStage ? (
                      <span className="mt-1 block text-xs text-slate-body">{c.iimsStage}</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {cases.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-body">
                  No cases match. Open one to start the register.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
