import { type NextRequest } from "next/server";
import { requireCapability } from "@/features/capabilities/service";
import { renderReportDocx } from "@/features/dashboard/export/docx";
import { renderReportPdf } from "@/features/dashboard/export/pdf";
import { renderReportXlsx } from "@/features/dashboard/export/xlsx";
import {
  buildReport,
  isExportFormat,
  isKpiMetric,
  type ExportFormat,
} from "@/features/dashboard/report";

const TYPES: Record<ExportFormat, { mime: string; ext: string }> = {
  pdf: { mime: "application/pdf", ext: "pdf" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
  },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: "xlsx",
  },
};

/** Downloads any KPI report as PDF, Word or Excel from the one report model. */
export async function GET(request: NextRequest) {
  await requireCapability("view_kpi");

  const sp = request.nextUrl.searchParams;
  const metric = sp.get("metric") ?? "";
  const format = sp.get("format") ?? "";
  if (!isKpiMetric(metric)) return new Response("Unknown measure.", { status: 400 });
  if (!isExportFormat(format)) return new Response("Unknown format.", { status: 400 });

  const report = await buildReport(metric, { currency: sp.get("currency") || undefined });
  const body =
    format === "pdf"
      ? await renderReportPdf(report)
      : format === "docx"
        ? await renderReportDocx(report)
        : await renderReportXlsx(report);

  const { mime, ext } = TYPES[format];
  const filename = `prima-${metric}-${report.generatedAt}.${ext}`;

  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(body.length),
      "Cache-Control": "no-store",
    },
  });
}
