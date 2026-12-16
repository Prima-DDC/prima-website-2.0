import { FileSpreadsheet, FileText, FileType2 } from "lucide-react";
import type { KpiMetric } from "./report";

const FORMATS = [
  { format: "pdf", label: "PDF", Icon: FileText },
  { format: "docx", label: "Word", Icon: FileType2 },
  { format: "xlsx", label: "Excel", Icon: FileSpreadsheet },
] as const;

/**
 * Download the measure as a report. Plain links rather than a menu: the
 * route streams the file, so no client JavaScript is involved.
 */
export function DownloadReport({
  metric,
  currency,
}: {
  metric: KpiMetric;
  currency?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-body">
        Download
      </span>
      {FORMATS.map(({ format, label, Icon }) => {
        const params = new URLSearchParams({ metric, format });
        if (currency) params.set("currency", currency);
        return (
          <a
            key={format}
            href={`/admin/kpi/export?${params.toString()}`}
            className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:border-brand hover:text-brand"
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
          </a>
        );
      })}
    </div>
  );
}
