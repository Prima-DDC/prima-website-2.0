import Link from "next/link";
import { requireCapability } from "@/features/capabilities/service";
import { ChartCard, ColumnChart, SERIES_COLORS } from "@/features/dashboard/charts";
import { EmptyNote, KpiHeader, StatRow } from "@/features/dashboard/KpiHeader";
import { getReceivablesKpi } from "@/features/dashboard/queries";
import { formatMoney } from "@/features/ops/config";

export default async function ReceivablesKpiPage() {
  await requireCapability("view_kpi");
  const kpi = await getReceivablesKpi();
  const outstanding = kpi.outstanding[0];
  const overdue = kpi.overdue[0];

  return (
    <div className="mx-auto max-w-6xl">
      <KpiHeader
        title="Receivables"
        metric="receivables"
        intro="Approved invoices that are not yet settled in full. Part payments are deducted, so the outstanding figure is what is still owed."
        action={{ href: "/admin/accounting", label: "Open accounting" }}
      />

      {kpi.rows.length === 0 ? (
        <EmptyNote>
          Nothing is outstanding. This measure counts approved invoices that
          are not yet settled in full, so it fills in as invoices are raised
          and approved.
        </EmptyNote>
      ) : (
        <>
          <StatRow
            stats={[
              {
                label: "Outstanding",
                value: outstanding
                  ? formatMoney(outstanding.amount, outstanding.currency)
                  : "0",
                hint: `${outstanding?.count ?? 0} invoice(s)`,
              },
              {
                label: "Past due",
                value: overdue ? formatMoney(overdue.amount, overdue.currency) : "0",
                hint: `${overdue?.count ?? 0} invoice(s)`,
              },
              {
                label: "Collected this year",
                value: kpi.collectedThisYear[0]
                  ? formatMoney(
                      kpi.collectedThisYear[0].amount,
                      kpi.collectedThisYear[0].currency,
                    )
                  : "0",
                hint: "Payments recorded in Accounting",
              },
              {
                label: "Oldest overdue",
                value: `${kpi.rows[0]?.daysLate ?? 0} days`,
                hint: kpi.rows[0]?.docNumber ?? "",
              },
            ]}
          />

          <div className="mt-6">
            <ChartCard
              title={`Ageing of outstanding invoices (${kpi.currency})`}
              subtitle="How long each open invoice has been past its due date, counting only what is still owed."
            >
              <ColumnChart
                labels={kpi.ageing.map((a) => a.label)}
                series={[
                  {
                    name: `Outstanding ${kpi.currency}`,
                    color: SERIES_COLORS[0],
                    values: kpi.ageing.map((a) => a.amount),
                  },
                ]}
                unitLabel="Ageing band"
                format={(n) => formatMoney(n, kpi.currency)}
              />
            </ChartCard>
          </div>

          <h2 className="mt-10 font-semibold text-navy">Open invoices</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Invoiced</th>
                  <th className="px-4 py-3 font-semibold">Received</th>
                  <th className="px-4 py-3 font-semibold">Outstanding</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 font-semibold">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {kpi.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/ops/${r.id}`}
                        className="font-semibold text-navy hover:text-brand"
                      >
                        {r.docNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-body">{r.client}</td>
                    <td className="px-4 py-3 text-slate-body">
                      {formatMoney(r.total, r.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-body">
                      {r.received > 0 ? formatMoney(r.received, r.currency) : "-"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy">
                      {formatMoney(r.amount, r.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-body">{r.dueDate ?? "-"}</td>
                    <td className="px-4 py-3">
                      {r.daysLate > 0 ? (
                        <span className="font-semibold text-red-700">
                          {r.daysLate} day{r.daysLate === 1 ? "" : "s"} late
                        </span>
                      ) : (
                        <span className="text-slate-body">Not yet due</span>
                      )}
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
