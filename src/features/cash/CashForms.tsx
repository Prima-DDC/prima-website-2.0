"use client";

import { CheckCircle2, Landmark, PlusCircle } from "lucide-react";
import { useActionState } from "react";
import { addCashAccount, recordBalance, type CashState } from "./actions";
import type { CashAccount } from "./queries";

const inputClass =
  "w-full rounded-md border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/20";

const initialState: CashState = { error: null };

function Feedback({ state }: { state: CashState }) {
  if (state.error) {
    return (
      <p
        className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        role="alert"
      >
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p
        className="flex items-center gap-2 rounded-md border border-brand/30 bg-mist px-3 py-2 text-sm text-brand-dark"
        role="status"
      >
        <CheckCircle2 className="h-4 w-4" aria-hidden />
        {state.success}
      </p>
    );
  }
  return null;
}

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-navy">
      {children}
    </label>
  );
}

export function RecordBalanceForm({ accounts }: { accounts: CashAccount[] }) {
  const [state, formAction, pending] = useActionState(recordBalance, initialState);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form
      key={state.success ?? "new"}
      action={formAction}
      className="space-y-4 rounded-lg border border-line bg-white p-6"
    >
      <div>
        <h2 className="text-lg font-bold text-navy">Record a balance</h2>
        <p className="mt-1 text-sm text-slate-body">
          One reading per account per day. Recording the same day again
          corrects it.
        </p>
      </div>
      <Feedback state={state} />

      {accounts.length === 0 ? (
        <p className="text-sm text-slate-body">Add a bank account first.</p>
      ) : (
        <>
          <div>
            <Label htmlFor="cash-account">Account</Label>
            <select id="cash-account" name="accountId" className={inputClass}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.bank}, {a.currency})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="cash-balance">Balance</Label>
              <input
                id="cash-balance"
                name="balance"
                inputMode="decimal"
                placeholder="0.00"
                className={inputClass}
              />
            </div>
            <div>
              <Label htmlFor="cash-asof">As of</Label>
              <input
                id="cash-asof"
                name="asOf"
                type="date"
                max={today}
                defaultValue={today}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="cash-note">Note (optional)</Label>
            <input id="cash-note" name="note" maxLength={300} className={inputClass} />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" aria-hidden />
            {pending ? "Saving..." : "Record balance"}
          </button>
        </>
      )}
    </form>
  );
}

export function AddAccountForm() {
  const [state, formAction, pending] = useActionState(addCashAccount, initialState);

  return (
    <form
      key={state.success ?? "new"}
      action={formAction}
      className="space-y-4 rounded-lg border border-line bg-white p-6"
    >
      <div>
        <h2 className="text-lg font-bold text-navy">Add a bank account</h2>
        <p className="mt-1 text-sm text-slate-body">
          Each account holds one currency. The cash position sums the latest
          balance per account, per currency.
        </p>
      </div>
      <Feedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="acct-name">Account name</Label>
          <input id="acct-name" name="name" maxLength={120} className={inputClass} />
        </div>
        <div>
          <Label htmlFor="acct-bank">Bank</Label>
          <input id="acct-bank" name="bank" maxLength={120} className={inputClass} />
        </div>
        <div>
          <Label htmlFor="acct-currency">Currency</Label>
          <input
            id="acct-currency"
            name="currency"
            maxLength={3}
            placeholder="GHS"
            className={`${inputClass} uppercase`}
          />
        </div>
        <div>
          <Label htmlFor="acct-country">Country</Label>
          <input
            id="acct-country"
            name="country"
            defaultValue="Ghana"
            maxLength={60}
            className={inputClass}
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded border border-line px-5 py-2.5 text-sm font-semibold text-navy transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Landmark className="h-4 w-4" aria-hidden />
        {pending ? "Adding..." : "Add account"}
      </button>
    </form>
  );
}
