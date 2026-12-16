import { requireCapability } from "@/features/capabilities/service";
import { cashTrend } from "@/features/cash/queries";
import {
  BarList,
  ChartCard,
  LineChart,
  SERIES_COLORS,
} from "@/features/dashboard/charts";
import { EmptyNote, KpiHeader, StatRow } from "@/features/dashboard/KpiHeader";
import { getCashKpi } from "@/features/dashboard/queries";
import { formatMoney } from "@/features/ops/config";

export default async function CashKpiPage() {
  await requireCapability("view_kpi");
  const { totals, accounts, empty } = await getCashKpi();
  const primary = totals[0];
  const trend = primary ? await cashTrend(primary.currency, 12) : [];

  return (
    <div className="mx-auto max-w-6xl">
      <KpiHeader
        title="Cash position"
        metric="cash"
        intro="Available bank balances, as recorded by Finance. Each account holds one currency and currencies are never combined."
        action={{ href: "/admin/accounting/cash", label: "Record a balance" }}
      />

      {empty ? (
        <EmptyNote>
          No bank balance has been recorded yet. Finance enters balances under
          Accounting, then this measure and its history fill in.
        </EmptyNote>
      ) : (
        <>
          <StatRow
            stats={totals.map((t) => ({
              label: `Available ${t.currency}`,
              value: formatMoney(t.total, t.currency),
              hint: `${t.accounts} account${t.accounts === 1 ? "" : "s"}, oldest reading ${t.oldestAsOf}`,
            }))}
          />

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard
              title="Balance by account"
              subtitle="The latest reading recorded against each account."
            >
              <BarList
                rows={accounts
                  .filter((a) => a.balance !== null)
                  .map((a) => ({
                    label: `${a.name} (${a.bank})`,
                    value: a.balance ?? 0,
                    hint: a.asOf ?? undefined,
                  }))}
                format={(n) => formatMoney(n, primary?.currency ?? "GHS")}
              />
            </ChartCard>

            <ChartCard
              title={`Position over time (${primary?.currency ?? ""})`}
              subtitle="Each point sums the most recent balance held by every account on that date."
            >
              {trend.length > 1 ? (
                <LineChart
                  labels={trend.map((p) => p.asOf.slice(5))}
                  series={[
                    {
                      name: `Total ${primary?.currency}`,
                      color: SERIES_COLORS[0],
                      values: trend.map((p) => p.total),
                    },
                  ]}
                  unitLabel="Date"
                />
              ) : (
                <p className="text-sm text-slate-body">
                  A trend appears once balances have been recorded on two or
                  more dates.
                </p>
              )}
            </ChartCard>
          </div>

          {accounts.some((a) => a.balance === null) ? (
            <EmptyNote>
              {accounts.filter((a) => a.balance === null).length} account(s)
              have no balance recorded yet and are left out of the totals.
            </EmptyNote>
          ) : null}
        </>
      )}
    </div>
  );
}
