import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmDialog";
import { requireCapability } from "@/features/capabilities/service";
import { deleteCase } from "@/features/cases/actions";
import { CaseForm } from "@/features/cases/CaseForm";
import { CaseOriginBadge } from "@/features/cases/CaseOriginBadge";
import { CaseStatusPill } from "@/features/cases/CaseStatusPill";
import { CaseTasksPanel } from "@/features/cases/CaseTasksPanel";
import { caseBucket, isMirrored, turnaroundDays } from "@/features/cases/config";
import { MirroredCasePanel } from "@/features/cases/MirroredCasePanel";
import { getCase, listCaseTasks, listOfficers } from "@/features/cases/queries";

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireCapability("manage_cases");
  const { id } = await params;
  const item = await getCase(id);
  if (!item) notFound();

  const mirrored = isMirrored(item);
  // Only a mirrored case has tasks: a case opened on this register is not an
  // investigation in the IIMS yet, so there is nothing to show and no query to
  // spend on finding that out.
  const [officers, tasks] = await Promise.all([
    mirrored ? Promise.resolve([]) : listOfficers(),
    mirrored ? listCaseTasks(item.id) : Promise.resolve([]),
  ]);
  const turnaround = turnaroundDays(item);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/admin/cases"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-body hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Investigations
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">{item.caseNumber}</h1>
          <p className="mt-1 text-sm text-slate-body">
            {item.title} for {item.clientName}
          </p>
          <CaseOriginBadge c={item} />
        </div>
        <CaseStatusPill bucket={caseBucket(item)} />
      </div>

      {turnaround !== null ? (
        <p className="mt-3 text-sm text-slate-body">
          Completed in {turnaround} day{turnaround === 1 ? "" : "s"}, opened{" "}
          {item.openedOn} and closed {item.completedOn}.
        </p>
      ) : null}

      {mirrored ? (
        <div className="mt-8 space-y-6">
          <MirroredCasePanel c={item} />
          <CaseTasksPanel tasks={tasks} />
        </div>
      ) : (
        <>
          <div className="mt-8">
            <CaseForm officers={officers} current={item} />
          </div>

          <form action={deleteCase} className="mt-6">
            <input type="hidden" name="id" value={item.id} />
            <ConfirmButton
              dialog={{
                tone: "danger",
                title: `Delete ${item.caseNumber}?`,
                message:
                  "The case is removed from the register and from every KPI figure. This cannot be undone.",
                confirmLabel: "Delete case",
              }}
              className="inline-flex items-center gap-2 rounded border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete case
            </ConfirmButton>
          </form>
        </>
      )}
    </div>
  );
}
