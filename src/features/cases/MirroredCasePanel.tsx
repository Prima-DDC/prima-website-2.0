import { ExternalLink, Info, Lock } from "lucide-react";
import { CASE_PRIORITY_LABELS, iimsCaseUrl, type CaseRow } from "./config";

/**
 * What a case run in the PDDC IIMS looks like from this register.
 *
 * It replaces the edit form rather than disabling it. A form whose fields are
 * all greyed out invites somebody to keep trying; a panel that says where the
 * case is edited and offers the link answers the question instead.
 */
export function MirroredCasePanel({ c }: { c: CaseRow }) {
  const href = iimsCaseUrl(c);

  const facts: Array<[string, string]> = [
    ["PDDC reference", c.iimsCaseRef ?? "-"],
    ["Lifecycle stage", c.iimsStage ?? "-"],
    ["Case type", c.caseType],
    ["Priority", CASE_PRIORITY_LABELS[c.priority]],
    ["Officer", c.assignedToName ?? "Unassigned"],
    ["Opened", c.openedOn],
    ["Due", c.dueOn ?? "Not set"],
    ["Completed", c.completedOn ?? "Not yet"],
    ["Classification", c.iimsClassification ?? "-"],
  ];

  return (
    <div className="rounded-lg border border-line bg-white">
      <div className="flex flex-wrap items-start gap-3 border-b border-line bg-mist/60 px-5 py-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-navy" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-navy">
            This case is run in the PDDC IIMS
          </h2>
          <p className="mt-1 text-sm text-slate-body">
            The register mirrors it so the firm&apos;s KPIs count it, and keeps it
            read-only so the two systems cannot disagree. Stage changes,
            assignments and closure all happen in the IIMS.
            {c.syncedAt ? (
              <> Last brought across on {new Date(c.syncedAt).toLocaleString("en-GB")}.</>
            ) : null}
          </p>
        </div>
        {href ? (
          <a
            href={href}
            className="inline-flex items-center gap-2 rounded bg-navy px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy/90"
          >
            Open in the IIMS
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        ) : null}
      </div>

      {c.detailWithheld ? (
        <div className="flex items-start gap-3 border-b border-line bg-amber-50 px-5 py-4">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-900" aria-hidden />
          <p className="text-sm text-amber-900">
            This case is classified above Confidential. Its title and client are
            deliberately not held in this register: it is counted here and read
            in the IIMS by someone cleared for it.
          </p>
        </div>
      ) : null}

      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 px-5 py-5 sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-line/60 pb-2">
            <dt className="text-sm text-slate-body">{label}</dt>
            <dd className="text-right text-sm font-semibold text-navy">{value}</dd>
          </div>
        ))}
      </dl>

      {c.summary ? (
        <div className="border-t border-line px-5 py-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-body">
            Summary
          </h3>
          <p className="mt-1 text-sm whitespace-pre-line text-navy">{c.summary}</p>
        </div>
      ) : null}
    </div>
  );
}
