import { requireCapability } from "@/features/capabilities/service";
import { ChartCard, ColumnChart, LineChart, SERIES_COLORS } from "@/features/dashboard/charts";
import { EmptyNote, KpiHeader, StatRow } from "@/features/dashboard/KpiHeader";
import { getRevenueKpi, monthLabel } from "@/features/dashboard/queries";
import { formatMoney } from "@/features/ops/config";

export default async function RevenueKpiPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireCapability("view_kpi");
  const sp = await searchParams;
  const kpi = await getRevenueKpi(sp.currency);
  const labels = kpi.months.map(monthLabel);
  const money = (n: number) => formatMoney(n, kpi.currency);
  const twelveMonthMargin = kpi.totals.invoiced - kpi.totals.disbursed;

  return (
    <div className="mx-auto max-w-6xl">
      <KpiHeader
        title="Revenue"
        metric="revenue"
        currency={kpi.currency}
        intro="Monthly performance in one currency at a time: what was invoiced, what was collected against those invoices, and what the firm disbursed over the same months."
        action={{ href: "/admin/accounting", label: "Open accounting" }}
      />

      {kpi.otherCurrencies.length > 0 ? (
        <p className="mt-4 text-sm text-slate-body">
          Showing {kpi.currency}. Also recorded:{" "}
          {kpi.otherCurrencies.map((c, i) => (
            <span key={c}>
              {i > 0 ? ", " : ""}
              <a className="font-semibold text-brand hover:text-brand-dark" href={`?currency=${c}`}>
                {c}
              </a>
            </span>
          ))}
          . Currencies are never combined.
        </p>
      ) : null}

      <StatRow
        stats={[
          {
            label: "Invoiced, 12 months",
            value: money(kpi.totals.invoiced),
            hint: "Approved invoices",
          },
          {
            label: "Collected, 12 months",
            value: money(kpi.totals.collected),
            hint: "Payments recorded in Accounting",
          },
          {
            label: "Disbursed, 12 months",
            value: money(kpi.totals.disbursed),
            hint: "Approved funds, expenses and petty cash",
          },
          {
            label: "Invoiced less disbursed",
            value: money(twelveMonthMargin),
            hint: "A cash-basis margin, not audited profit",
          },
        ]}
      />

      <div className="mt-6">
        <ChartCard
          title={`Invoiced, collected and disbursed by month (${kpi.currency})`}
          subtitle="Approved documents only, placed in the month they were raised; a payment sits in the month it was received, part payments included."
        >
          <ColumnChart
            labels={labels}
            series={[
              { name: "Invoiced", color: SERIES_COLORS[0], values: kpi.invoiced },
              { name: "Collected", color: SERIES_COLORS[1], values: kpi.collected },
              { name: "Disbursed", color: SERIES_COLORS[2], values: kpi.disbursed },
            ]}
            unitLabel="Month"
            format={money}
          />
        </ChartCard>
      </div>

      <div className="mt-6">
        <ChartCard
          title={`Invoiced less disbursed by month (${kpi.currency})`}
          subtitle="A cash-basis view of what the firm billed against what it spent. It is not audited profit: payroll, tax and overheads are not held in this workspace."
        >
          <LineChart
            labels={labels}
            series={[{ name: "Margin", color: SERIES_COLORS[3], values: kpi.margin }]}
            unitLabel="Month"
            format={money}
          />
        </ChartCard>
      </div>

      {kpi.totals.invoiced === 0 ? (
        <EmptyNote>
          No approved invoices fall in the last twelve months, so revenue reads
          zero. Raise and approve an invoice and it lands here; the disbursement
          side is already populated from approved money requests.
        </EmptyNote>
      ) : null}
    </div>
  );
}
