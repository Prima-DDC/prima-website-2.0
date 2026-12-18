import { ClipboardList, Lock } from "lucide-react";
import { iimsCaseUrl, isTaskOverdue, taskPriorityLabel, taskStatusLabel } from "./config";
import type { CaseTaskRow } from "./queries";

/**
 * The work items on an investigation, as the PDDC IIMS reports them.
 *
 * Read-only, and said so plainly: tasks are created, assigned and closed in
 * the IIMS, and this register mirrors them so the admin screens and the CEO
 * dashboard can report progress without a second source of truth.
 */
export function CaseTasksPanel({ tasks }: { tasks: CaseTaskRow[] }) {
  const open = tasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");
  const overdue = open.filter((t) => isTaskOverdue(t));

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <header className="border-b border-slate-200 px-5 py-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-navy">
          <ClipboardList className="h-4 w-4 text-brand" aria-hidden />
          Investigation tasks
        </h2>
        <p className="mt-1 text-sm text-slate-body">
          {tasks.length === 0
            ? "No tasks have been raised on this investigation yet."
            : `${tasks.length} task${tasks.length === 1 ? "" : "s"}, ${open.length} still open` +
              (overdue.length > 0 ? `, ${overdue.length} overdue` : "") +
              ". Raised and closed in the PDDC IIMS."}
        </p>
      </header>

      {tasks.length > 0 ? (
        <ul className="divide-y divide-slate-100">
          {tasks.map((t) => (
            <li key={t.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-3">
              <span className="font-mono text-xs text-slate-500">{t.ref}</span>
              <span className="min-w-0 flex-1 text-sm font-semibold text-navy">
                {t.title ?? (
                  <span className="inline-flex items-center gap-1.5 font-normal text-amber-700">
                    <Lock className="h-3.5 w-3.5" aria-hidden />
                    Restricted
                  </span>
                )}
              </span>
              <span className="text-sm text-slate-body">{taskStatusLabel(t.status)}</span>
              <span className="text-xs text-slate-500">
                {taskPriorityLabel(t.priority)} priority
              </span>
              {t.assignedToName ? (
                <span className="text-xs text-slate-500">{t.assignedToName}</span>
              ) : (
                <span className="text-xs text-slate-400">Unassigned</span>
              )}
              {t.dueOn ? (
                <span
                  className={
                    isTaskOverdue(t)
                      ? "text-xs font-semibold text-red-700"
                      : "text-xs text-slate-500"
                  }
                >
                  Due {t.dueOn}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/**
 * The same tasks, for somebody's own dashboard rather than one case.
 *
 * Shown to the person they are assigned to, whether or not running cases is
 * their job: being given work in the IIMS should not mean having to open the
 * IIMS to find out.
 */
export function MyTasksPanel({ tasks }: { tasks: CaseTaskRow[] }) {
  if (tasks.length === 0) return null;

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <header className="border-b border-slate-200 px-5 py-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-navy">
          <ClipboardList className="h-4 w-4 text-brand" aria-hidden />
          Your investigation tasks
        </h2>
        <p className="mt-1 text-sm text-slate-body">
          Assigned to you in the PDDC IIMS, where they are worked on.
        </p>
      </header>
      <ul className="divide-y divide-slate-100">
        {tasks.map((t) => {
          const href = iimsCaseUrl(t);
          return (
            <li key={t.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-3">
              <span className="font-mono text-xs text-slate-500">{t.ref}</span>
              <span className="min-w-0 flex-1 text-sm font-semibold text-navy">
                {t.title ?? <span className="font-normal text-amber-700">Restricted</span>}
              </span>
              {href ? (
                <a
                  href={href}
                  className="text-xs font-semibold text-brand hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.caseNumber}
                </a>
              ) : (
                <span className="text-xs text-slate-500">{t.caseNumber}</span>
              )}
              <span className="text-sm text-slate-body">{taskStatusLabel(t.status)}</span>
              {t.dueOn ? (
                <span
                  className={
                    isTaskOverdue(t)
                      ? "text-xs font-semibold text-red-700"
                      : "text-xs text-slate-500"
                  }
                >
                  Due {t.dueOn}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
