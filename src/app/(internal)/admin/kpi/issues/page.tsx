import Link from "next/link";
import { requireCapability } from "@/features/capabilities/service";
import { ChartCard, DonutChart, ISSUE_SOURCE_COLORS } from "@/features/dashboard/charts";
import { EmptyNote, KpiHeader, StatRow } from "@/features/dashboard/KpiHeader";
import { getIssuesKpi } from "@/features/dashboard/queries";

const KIND_LABELS = {
  approval: "Awaiting sign-off",
  case: "Overdue case",
  ticket: "Support issue",
  enquiry: "Unread enquiry",
} as const;

export default async function IssuesKpiPage() {
  await requireCapability("view_kpi");
  const kpi = await getIssuesKpi();

  const slices = (["approval", "case", "ticket", "enquiry"] as const).map((k) => ({
    label: KIND_LABELS[k],
    value: kpi.counts[k],
    color: ISSUE_SOURCE_COLORS[k],
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <KpiHeader
        title="Management issues"
        metric="issues"
        intro="Everything open and waiting on a decision: requests awaiting sign-off, cases past their due date, unresolved staff support issues, and website enquiries nobody has picked up."
      />

      {kpi.total === 0 ? (
        <EmptyNote>
          Nothing is outstanding. Every request has been signed off, no case is
          past its due date, no support issue is open and every enquiry has
          been read.
        </EmptyNote>
      ) : (
        <>
          <StatRow
            stats={[
              { label: "Open matters", value: String(kpi.total), hint: "Across all four sources" },
              {
                label: `Waiting over ${kpi.stalledAfterDays} days`,
                value: String(kpi.stalled),
                hint: "Stalled and worth chasing",
              },
              {
                label: "Oldest",
                value: `${kpi.matters[0]?.ageDays ?? 0} days`,
                hint: kpi.matters[0]?.label ?? "",
              },
              {
                label: "Awaiting sign-off",
                value: String(kpi.counts.approval),
                hint: "Requests in the approval chain",
              },
            ]}
          />

          <div className="mt-6">
            <ChartCard title="Where the matters sit" subtitle="By source.">
              <DonutChart
                slices={slices}
                centerValue={String(kpi.total)}
                centerLabel="open matters"
              />
            </ChartCard>
          </div>

          <h2 className="mt-10 font-semibold text-navy">Open matters, oldest first</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                  <th className="px-4 py-3 font-semibold">Waiting</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {kpi.matters.map((m) => (
                  <tr key={`${m.kind}-${m.label}-${m.ageDays}`}>
                    <td className="px-4 py-3">
                      <Link href={m.href} className="font-semibold text-navy hover:text-brand">
                        {m.label}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-body">{KIND_LABELS[m.kind]}</td>
                    <td className="px-4 py-3 text-slate-body">{m.detail}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          m.ageDays > kpi.stalledAfterDays
                            ? "font-semibold text-red-700"
                            : "text-slate-body"
                        }
                      >
                        {m.ageDays} day{m.ageDays === 1 ? "" : "s"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
