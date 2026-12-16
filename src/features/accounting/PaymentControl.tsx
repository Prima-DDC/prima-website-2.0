"use client";

import { Check, CircleDashed, CircleDollarSign } from "lucide-react";
import { useActionState, useState } from "react";
import { setPaymentStatus, type AccountingState } from "./actions";
import { PAYMENT_LABELS, PAYMENT_STATUSES, type PaymentStatus } from "./payments";

const initialState: AccountingState = { error: null };

const ICONS: Record<PaymentStatus, typeof Check> = {
  unpaid: CircleDashed,
  partial: CircleDollarSign,
  paid: Check,
};

/**
 * Sets a money document to unpaid, partly paid or fully paid. The amount only
 * appears for a part payment, because that is the only state where the figure
 * is not already known from the document total.
 */
export function PaymentControl({
  docId,
  status,
  amountPaid,
  currency,
  reference,
}: {
  docId: string;
  status: PaymentStatus;
  amountPaid: number;
  currency: string;
  reference?: string | null;
}) {
  const [state, action, pending] = useActionState(setPaymentStatus, initialState);
  const [choice, setChoice] = useState<PaymentStatus>(status);

  const changed = choice !== status;

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="docId" value={docId} />
      <input type="hidden" name="status" value={choice} />

      <div className="inline-flex overflow-hidden rounded border border-line" role="group">
        {PAYMENT_STATUSES.map((s) => {
          const Icon = ICONS[s];
          const active = choice === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={active}
              onClick={() => setChoice(s)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors ${
                active
                  ? "bg-brand text-white"
                  : "bg-white text-slate-body hover:bg-mist hover:text-navy"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {PAYMENT_LABELS[s]}
            </button>
          );
        })}
      </div>

      {choice === "partial" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="text-[11px] font-semibold uppercase tracking-wide text-slate-body"
            htmlFor={`amount-${docId}`}
          >
            Received ({currency})
          </label>
          <input
            id={`amount-${docId}`}
            name="amountPaid"
            inputMode="decimal"
            defaultValue={amountPaid > 0 ? String(amountPaid) : ""}
            placeholder="Amount received"
            className="w-32 rounded border border-line bg-white px-2 py-1 text-xs outline-none focus:border-brand"
          />
        </div>
      ) : null}

      {choice !== "unpaid" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="text-[11px] font-semibold uppercase tracking-wide text-slate-body"
            htmlFor={`ref-${docId}`}
          >
            Reference
          </label>
          <input
            id={`ref-${docId}`}
            name="reference"
            defaultValue={reference ?? ""}
            placeholder="Optional"
            maxLength={200}
            className="w-40 rounded border border-line bg-white px-2 py-1 text-xs outline-none focus:border-brand"
          />
        </div>
      ) : null}

      {/* Nothing to save on an untouched unpaid document; every other state
          can have its amount or reference corrected. */}
      {changed || choice !== "unpaid" ? (
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-brand px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
        >
          {pending ? "Saving..." : "Save payment"}
        </button>
      ) : null}

      {state.error ? (
        <p className="text-[11px] text-red-600" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="text-[11px] text-brand-dark" role="status">
          {state.success}
        </p>
      ) : null}
    </form>
  );
}
