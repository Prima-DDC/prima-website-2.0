import { ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

/**
 * One tile of the executive dashboard: the heading says what is measured, the
 * headline carries the figure read off the records, and the footnote says what
 * sits behind it. The whole tile is the link to the analytics.
 */
export function KpiTile({
  href,
  Icon,
  category,
  value,
  caption,
  note,
  tone = "normal",
}: {
  href: string;
  Icon: LucideIcon;
  category: string;
  value: string;
  caption: string;
  note?: string;
  tone?: "normal" | "alert" | "muted";
}) {
  const valueTone =
    tone === "alert" ? "text-red-700" : tone === "muted" ? "text-slate-body" : "text-navy";

  return (
    <Link
      href={href}
      className="group flex flex-col rounded-xl border border-line bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/10"
    >
      <div className="flex items-start justify-between">
        <Icon className="h-5 w-5 text-brand" aria-hidden />
        <ArrowUpRight className="h-4 w-4 text-slate-body/40 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand" />
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-body">{category}</p>
      <p className={`mt-1 font-serif text-3xl font-bold leading-tight ${valueTone}`}>
        {value}
      </p>
      <p className="mt-2 text-sm text-slate-body">{caption}</p>
      {note ? <p className="mt-3 text-xs text-slate-body/80">{note}</p> : null}
    </Link>
  );
}
