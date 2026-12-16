import { requireCapability } from "@/features/capabilities/service";
import {
  BarList,
  ChartCard,
  ColumnChart,
  SERIES_COLORS,
} from "@/features/dashboard/charts";
import { EmptyNote, KpiHeader, StatRow } from "@/features/dashboard/KpiHeader";
import { getHrKpi, monthLabel } from "@/features/dashboard/queries";

export default async function HrKpiPage() {
  await requireCapability("view_kpi");
  const kpi = await getHrKpi();

  return (
    <div className="mx-auto max-w-6xl">
      <KpiHeader
        title="Human resources"
        metric="hr"
        intro="Staff performance read from the records the workspace holds: approved absence, request throughput, and the support issues staff have raised."
        action={{ href: "/admin/users", label: "Manage users" }}
      />

      <StatRow
        stats={[
          { label: "Headcount", value: String(kpi.headcount), hint: "Workspace accounts" },
          {
            label: "Absence days",
            value: String(kpi.absenceDaysThisYear),
            hint: "Approved, this year, business days",
          },
          {
            label: "Away today",
            value: String(kpi.staffOnLeaveToday.length),
            hint: kpi.staffOnLeaveToday.map((s) => s.name).join(", ") || "Nobody on approved leave",
          },
          {
            label: "Open support issues",
            value: String(kpi.openTickets),
            hint: "Raised by staff, not yet resolved",
          },
        ]}
      />

      <div className="mt-6">
        <ChartCard
          title="Approved absence by month"
          subtitle="Business days of leave and excuse duty, counted against the month the absence starts."
        >
          <ColumnChart
            labels={kpi.months.map(monthLabel)}
            series={[
              { name: "Absence days", color: SERIES_COLORS[2], values: kpi.absenceByMonth },
            ]}
            unitLabel="Month"
            format={(n) => String(Math.round(n))}
          />
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Requests filed in the last 90 days"
          subtitle="Throughput per staff member: the productivity signal the workspace actually records."
        >
          <BarList
            rows={kpi.topSubmitters}
            emptyLabel="No requests filed in the last 90 days."
          />
        </ChartCard>

        <ChartCard title="Roles held" subtitle="A user can hold more than one role.">
          <BarList rows={kpi.byRole} color={SERIES_COLORS[1]} />
        </ChartCard>
      </div>

      {kpi.staffOnLeaveToday.length > 0 ? (
        <>
          <h2 className="mt-10 font-semibold text-navy">Away today</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
                <tr>
                  <th className="px-4 py-3 font-semibold">Staff member</th>
                  <th className="px-4 py-3 font-semibold">Back after</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {kpi.staffOnLeaveToday.map((s) => (
                  <tr key={`${s.name}-${s.until}`}>
                    <td className="px-4 py-3 text-navy">{s.name}</td>
                    <td className="px-4 py-3 text-slate-body">{s.until}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <EmptyNote>
        Attendance here means approved absence. The workspace holds no
        clock-in records, so time on site is not measured and is deliberately
        not estimated.
      </EmptyNote>
    </div>
  );
}
