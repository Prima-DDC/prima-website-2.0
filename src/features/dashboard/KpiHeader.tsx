import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { DownloadReport } from "./DownloadReport";
import type { KpiMetric } from "./report";

export function KpiHeader({
  title,
  intro,
  metric,
  currency,
  action,
}: {
  title: string;
  intro: string;
  /** Which report the download links build. */
  metric: KpiMetric;
  currency?: string;
  action?: { href: string; label: string };
}) {
  return (
    <>
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-body hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Dashboard
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-body">{intro}</p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          {action ? (
            <Link
              href={action.href}
              className="rounded border border-line px-4 py-2 text-sm font-semibold text-navy transition-colors hover:border-brand hover:text-brand"
            >
              {action.label}
            </Link>
          ) : null}
          <DownloadReport metric={metric} currency={currency} />
        </div>
      </div>
    </>
  );
}

/** A row of plain figures above the charts. */
export function StatRow({
  stats,
}: {
  stats: Array<{ label: string; value: string; hint?: string }>;
}) {
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-lg border border-line bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-body">
            {s.label}
          </p>
          <p className="mt-2 font-serif text-2xl font-bold text-navy">{s.value}</p>
          {s.hint ? <p className="mt-1 text-xs text-slate-body">{s.hint}</p> : null}
        </div>
      ))}
    </div>
  );
}

/** Shown where a measure has no records behind it yet. */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-6 rounded-lg border border-dashed border-line bg-mist/40 px-5 py-6 text-sm text-slate-body">
      {children}
    </p>
  );
}
