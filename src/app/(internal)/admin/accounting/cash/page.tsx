import { ArrowLeft, Archive, RotateCcw } from "lucide-react";
import Link from "next/link";
import { requireCapability } from "@/features/capabilities/service";
import { setAccountActive } from "@/features/cash/actions";
import { AddAccountForm, RecordBalanceForm } from "@/features/cash/CashForms";
import {
  listAccounts,
  listBalanceEntries,
  totalByCurrency,
} from "@/features/cash/queries";
import { formatMoney } from "@/features/ops/config";

export default async function CashPage() {
  await requireCapability("manage_accounting");
  const [accounts, entries] = await Promise.all([
    listAccounts(true),
    listBalanceEntries(100),
  ]);
  const active = accounts.filter((a) => a.active);
  const totals = totalByCurrency(active);

  return (
    <div className="mx-auto max-w-6xl">
      <Link
        href="/admin/accounting"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-body hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Accounting
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-navy">Cash position</h1>
      <p className="mt-1 text-sm text-slate-body">
        Bank balances are not derivable from the request records, so Finance
        records them here. The CEO dashboard reads the latest balance per
        account.
      </p>

      {totals.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {totals.map((t) => (
            <div key={t.currency} className="rounded-lg border border-line bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-body">
                Available {t.currency}
              </p>
              <p className="mt-2 font-serif text-3xl font-bold text-navy">
                {formatMoney(t.total, t.currency)}
              </p>
              <p className="mt-1 text-xs text-slate-body">
                {t.accounts} account{t.accounts === 1 ? "" : "s"}
                {t.oldestAsOf ? `, oldest reading ${t.oldestAsOf}` : ""}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <RecordBalanceForm accounts={active} />
        <AddAccountForm />
      </div>

      <h2 className="mt-10 font-semibold text-navy">Accounts</h2>
      <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
            <tr>
              <th className="px-4 py-3 font-semibold">Account</th>
              <th className="px-4 py-3 font-semibold">Bank</th>
              <th className="px-4 py-3 font-semibold">Latest balance</th>
              <th className="px-4 py-3 font-semibold">As of</th>
              <th className="px-4 py-3 font-semibold">State</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {accounts.map((a) => (
              <tr key={a.id} className={a.active ? "" : "opacity-60"}>
                <td className="px-4 py-3 font-semibold text-navy">
                  {a.name}
                  <span className="block text-xs font-normal text-slate-body">
                    {a.country}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-body">{a.bank}</td>
                <td className="px-4 py-3 text-navy">
                  {a.balance === null ? "Not recorded" : formatMoney(a.balance, a.currency)}
                </td>
                <td className="px-4 py-3 text-slate-body">{a.asOf ?? "-"}</td>
                <td className="px-4 py-3 text-slate-body">
                  {a.active ? "Active" : "Archived"}
                </td>
                <td className="px-4 py-3 text-right">
                  <form action={setAccountActive}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="active" value={a.active ? "false" : "true"} />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-body hover:text-brand"
                    >
                      {a.active ? (
                        <>
                          <Archive className="h-3.5 w-3.5" aria-hidden />
                          Archive
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                          Restore
                        </>
                      )}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-body">
                  No accounts yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 font-semibold text-navy">Recorded readings</h2>
      <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-mist/60 text-xs uppercase tracking-wide text-slate-body">
            <tr>
              <th className="px-4 py-3 font-semibold">As of</th>
              <th className="px-4 py-3 font-semibold">Account</th>
              <th className="px-4 py-3 font-semibold">Balance</th>
              <th className="px-4 py-3 font-semibold">Recorded by</th>
              <th className="px-4 py-3 font-semibold">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3 text-slate-body">{e.asOf}</td>
                <td className="px-4 py-3 text-navy">{e.accountName}</td>
                <td className="px-4 py-3 text-navy">{formatMoney(e.balance, e.currency)}</td>
                <td className="px-4 py-3 text-slate-body">{e.recordedBy ?? "-"}</td>
                <td className="px-4 py-3 text-slate-body">{e.note ?? ""}</td>
              </tr>
            ))}
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-body">
                  Nothing recorded yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
