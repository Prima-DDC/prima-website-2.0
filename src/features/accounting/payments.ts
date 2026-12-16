/**
 * Payment state of a money document. Shared by the server actions, the
 * accounting screens and the KPI readers so one rule decides what counts as
 * collected.
 */

export const PAYMENT_STATUSES = ["unpaid", "partial", "paid"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  partial: "Partly paid",
  paid: "Fully paid",
};

export function isPaymentStatus(v: string): v is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(v);
}

/**
 * What has actually been received against a document. Only the partial state
 * stores an amount: unpaid has collected nothing and paid has collected the
 * document total, so neither can drift out of step with the line items if a
 * document is later edited.
 */
export function collectedAmount(
  status: string,
  total: number,
  amountPaid: number,
): number {
  if (status === "paid") return total;
  if (status === "partial") return Math.min(amountPaid, total);
  return 0;
}

/** Still owed on a document. Never negative. */
export function outstandingAmount(
  status: string,
  total: number,
  amountPaid: number,
): number {
  return Math.max(0, total - collectedAmount(status, total, amountPaid));
}
