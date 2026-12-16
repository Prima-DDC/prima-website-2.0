import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface CashAccount {
  id: string;
  name: string;
  bank: string;
  currency: string;
  country: string;
  active: boolean;
  /** Most recent recorded balance, or null when none has been entered yet. */
  balance: number | null;
  asOf: string | null;
}

export interface BalanceEntry {
  id: string;
  accountId: string;
  accountName: string;
  currency: string;
  balance: number;
  asOf: string;
  note: string | null;
  recordedBy: string | null;
}

interface DbBalance {
  id: string;
  account_id: string;
  balance: string | number;
  as_of: string;
  note: string | null;
  profiles: { full_name: string | null; email: string } | null;
}

/**
 * Every account with its latest reading. Balances are fetched newest first and
 * the first row seen per account wins, which avoids a correlated subquery and
 * keeps this to two round trips.
 */
export async function listAccounts(includeInactive = false): Promise<CashAccount[]> {
  const db = createSupabaseAdminClient();
  let accountQuery = db
    .from("cash_accounts")
    .select("id, name, bank, currency, country, active")
    .order("sort")
    .order("name");
  if (!includeInactive) accountQuery = accountQuery.eq("active", true);

  const [{ data: accounts }, { data: balances }] = await Promise.all([
    accountQuery,
    db
      .from("cash_balances")
      .select("account_id, balance, as_of")
      .order("as_of", { ascending: false }),
  ]);

  const latest = new Map<string, { balance: number; asOf: string }>();
  for (const b of balances ?? []) {
    if (!latest.has(b.account_id)) {
      latest.set(b.account_id, { balance: Number(b.balance), asOf: b.as_of });
    }
  }

  return (accounts ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    bank: a.bank,
    currency: a.currency,
    country: a.country,
    active: a.active,
    balance: latest.get(a.id)?.balance ?? null,
    asOf: latest.get(a.id)?.asOf ?? null,
  }));
}

/** The recorded readings, newest first, for the history table. */
export async function listBalanceEntries(limit = 200): Promise<BalanceEntry[]> {
  const db = createSupabaseAdminClient();
  const [{ data }, { data: accounts }] = await Promise.all([
    db
      .from("cash_balances")
      .select("id, account_id, balance, as_of, note, profiles:recorded_by (full_name, email)")
      .order("as_of", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit),
    db.from("cash_accounts").select("id, name, currency"),
  ]);

  const byId = new Map((accounts ?? []).map((a) => [a.id, a]));
  return ((data as unknown as DbBalance[] | null) ?? []).map((b) => ({
    id: b.id,
    accountId: b.account_id,
    accountName: byId.get(b.account_id)?.name ?? "Unknown account",
    currency: byId.get(b.account_id)?.currency ?? "",
    balance: Number(b.balance),
    asOf: b.as_of,
    note: b.note,
    recordedBy: b.profiles?.full_name || b.profiles?.email || null,
  }));
}

export interface CashTotal {
  currency: string;
  total: number;
  accounts: number;
  /** Oldest "as of" among the accounts counted, so staleness is visible. */
  oldestAsOf: string | null;
}

/** Latest balances summed per currency. Currencies are never combined. */
export function totalByCurrency(accounts: CashAccount[]): CashTotal[] {
  const map = new Map<string, CashTotal>();
  for (const a of accounts) {
    if (a.balance === null) continue;
    const t = map.get(a.currency) ?? {
      currency: a.currency,
      total: 0,
      accounts: 0,
      oldestAsOf: null,
    };
    t.total += a.balance;
    t.accounts += 1;
    if (a.asOf && (!t.oldestAsOf || a.asOf < t.oldestAsOf)) t.oldestAsOf = a.asOf;
    map.set(a.currency, t);
  }
  return [...map.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}

export interface CashTrendPoint {
  asOf: string;
  total: number;
}

/**
 * The group cash position over time for one currency: on each date a reading
 * exists, every account's most recent balance up to that date is summed, so a
 * day when only one account was updated still shows the whole position.
 */
export async function cashTrend(currency: string, points = 12): Promise<CashTrendPoint[]> {
  const db = createSupabaseAdminClient();
  const [{ data: accounts }, { data: balances }] = await Promise.all([
    db.from("cash_accounts").select("id, currency").eq("currency", currency),
    db
      .from("cash_balances")
      .select("account_id, balance, as_of")
      .order("as_of", { ascending: true }),
  ]);

  const ids = new Set((accounts ?? []).map((a) => a.id));
  const relevant = (balances ?? []).filter((b) => ids.has(b.account_id));
  if (relevant.length === 0) return [];

  const running = new Map<string, number>();
  const byDate = new Map<string, number>();
  for (const b of relevant) {
    running.set(b.account_id, Number(b.balance));
    let sum = 0;
    for (const v of running.values()) sum += v;
    byDate.set(b.as_of, sum);
  }

  return [...byDate.entries()]
    .map(([asOf, total]) => ({ asOf, total }))
    .slice(-points);
}
