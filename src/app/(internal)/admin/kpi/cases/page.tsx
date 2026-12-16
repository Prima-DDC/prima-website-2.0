import Link from "next/link";
import { requireCapability } from "@/features/capabilities/service";
import { CASE_BUCKET_LABELS, daysOverdue } from "@/features/cases/config";
import {
  BarList,
  CASE_STATUS_COLORS,
  ChartCard,
  DonutChart,
  LineChart,
  SERIES_COLORS,
} from "@/features/dashboard/charts";
import { EmptyNote, KpiHeader, StatRow } from "@/features/dashboard/KpiHeader";
import { getCasesKpi, monthLabel } from "@/features/dashboard/queries";

export default async function CasesKpiPage() {
  await requireCapability("view_kpi");
  const kpi = await getCasesKpi();

  const slices = (["assigned", "ongoing", "completed", "overdue"] as const).map((k) => ({
    label: CASE_BUCKET_LABELS[k],
    value: kpi.buckets[k],
    color: CASE_STATUS_COLORS[k],
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <KpiHeader
        title="Investigations"
        metric="cases"
        intro="Case status across the register. A case still open past its due date is counted as overdue rather than by its stored status, so nothing sits in a stale state."
        action={{ href: "/admin/cases", label: "Open the register" }}
      />

      {kpi.total === 0 ? (
        <EmptyNote>
          The case register is empty. Open a case from the register and this
          measure, its status split and its monthly throughput fill in.
        </EmptyNote>
      ) : (
        <>
          <StatRow
            stats={[
              { label: "Open cases", value: String(kpi.open), hint: "Not yet completed" },
              {
                label: "Overdue",
                value: String(kpi.buckets.overdue),
                hint: "Past the due date",
              },
              {
                label: "Completed",
                value: String(kpi.buckets.completed),
                hint: "All time",
              },
              {
                label: "Median turnaround",
                value:
                  kpi.medianTurnaround === null
                    ? "No data"
                    : `${kpi.medianTurnaround} days`,
                hint: "Opened to completed",
              },
            ]}
          />

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard title="Case status" subtitle="Every case in the register.">
              <DonutChart
                slices={slices}
                centerValue={String(kpi.total)}
                centerLabel="cases"
              />
            </ChartCard>

            <ChartCard
              title="Open cases per officer"
              subtitle="Workload across the team, completed cases excluded."
            >
              <BarList rows={kpi.byOfficer} emptyLabel="No open cases." />
            </ChartCard>
          </div>

          <div className="mt-6">
            <ChartCard
              title="Opened and completed by month"
              subtitle="The last twelve months. A gap between the two lines is work accumulating."
            >
              <LineChart
                labels={kpi.months.map(monthLabel)}
                series={[
                  { name: "Opened", color: SERIES_COLORS[1], values: kpi.openedByMonth },
                  { name: "Completed", color: SERIES_COLORS[0], values: kpi.completedByMonth },
                ]}
                unitLabel="Month"
                format={(n) => String(Math.round(n))}
              />
            </ChartCard>
          </div>

          <div className="mt-6">
            <ChartCard title="Cases by type" subtitle="Across the whole register.">
              <BarList rows={kpi.byType} color={SERIES_COLORS[3]} />
            </ChartCard>
          </div>

          {kpi.overdueCases.length > 0 ? (
            <>
              <h2 className="mt-10 font-semibold text-navy">Overdue cases</h2>
              <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Case</th>
                      <th className="px-4 py-3 font-semibold">Client</th>
                      <th className="px-4 py-3 font-semibold">Officer</th>
                      <th className="px-4 py-3 font-semibold">Due</th>
                      <th className="px-4 py-3 font-semibold">Late by</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {kpi.overdueCases.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/cases/${c.id}`}
                            className="font-semibold text-navy hover:text-brand"
                          >
                            {c.caseNumber}
                          </Link>
                          <p className="text-xs text-slate-body">{c.title}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-body">{c.clientName}</td>
                        <td className="px-4 py-3 text-slate-body">
                          {c.assignedToName ?? "Unassigned"}
                        </td>
                        <td className="px-4 py-3 text-slate-body">{c.dueOn}</td>
                        <td className="px-4 py-3 font-semibold text-red-700">
                          {daysOverdue(c)} days
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
