import "server-only";
import ExcelJS from "exceljs";
import type { KpiReport } from "../report";

const NAVY = "FF1E2A54";
const MIST = "FFEEF5F1";
const LINE = "FFDDE5E0";

/** Excel sheet names cannot exceed 31 characters or carry : \ / ? * [ ]. */
function sheetName(heading: string, used: Set<string>): string {
  const base = heading.replace(/[:\\/?*[\]]/g, " ").slice(0, 28).trim() || "Sheet";
  let name = base;
  let i = 2;
  while (used.has(name.toLowerCase())) {
    name = `${base.slice(0, 26)} ${i}`;
    i += 1;
  }
  used.add(name.toLowerCase());
  return name;
}

/**
 * The same report as a workbook: a summary sheet with the headline figures,
 * then one sheet per table so each can be filtered and pivoted on its own.
 */
export async function renderReportXlsx(report: KpiReport): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PRIMA Due Diligence Consult";
  wb.created = new Date();

  const used = new Set<string>();
  const summary = wb.addWorksheet(sheetName("Summary", used));
  summary.columns = [{ width: 38 }, { width: 28 }, { width: 52 }];

  const title = summary.addRow([report.title]);
  title.font = { bold: true, size: 16, color: { argb: NAVY } };
  summary.addRow([`Generated ${report.generatedAt}`]).font = { size: 10 };
  summary.addRow(["PRIMA Due Diligence Consult, Ghana operations"]).font = { size: 10 };
  summary.addRow([]);
  const intro = summary.addRow([report.intro]);
  intro.alignment = { wrapText: true, vertical: "top" };
  summary.mergeCells(intro.number, 1, intro.number, 3);
  intro.height = 32;
  summary.addRow([]);

  const statHead = summary.addRow(["Measure", "Value", "Basis"]);
  statHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
  statHead.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  });
  for (const s of report.stats) {
    summary.addRow([s.label, s.value, s.hint ?? ""]);
  }

  if (report.notes.length > 0) {
    summary.addRow([]);
    summary.addRow(["Notes"]).font = { bold: true, color: { argb: NAVY } };
    for (const note of report.notes) {
      const row = summary.addRow([note]);
      summary.mergeCells(row.number, 1, row.number, 3);
      row.alignment = { wrapText: true, vertical: "top" };
    }
  }

  for (const t of report.tables) {
    const sheet = wb.addWorksheet(sheetName(t.heading, used));
    const heading = sheet.addRow([t.heading]);
    heading.font = { bold: true, size: 13, color: { argb: NAVY } };
    if (t.note) sheet.addRow([t.note]).font = { size: 10, italic: true };
    sheet.addRow([]);

    const head = sheet.addRow(t.columns);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
      cell.border = { bottom: { style: "thin", color: { argb: LINE } } };
    });

    t.rows.forEach((row, i) => {
      const added = sheet.addRow(row);
      if (i % 2 === 1) {
        added.eachCell((cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MIST } };
        });
      }
    });

    if (t.rows.length === 0) sheet.addRow(["Nothing to report."]).font = { italic: true };

    // Width from the longest cell in each column, within sane bounds.
    sheet.columns = t.columns.map((col, i) => ({
      width: Math.min(
        48,
        Math.max(12, col.length + 2, ...t.rows.map((r) => (r[i] ?? "").length + 2)),
      ),
    }));

    // Freeze the header and turn on filtering, so the sheet is usable as data.
    const headerRowNumber = head.number;
    sheet.views = [{ state: "frozen", ySplit: headerRowNumber }];
    if (t.rows.length > 0) {
      sheet.autoFilter = {
        from: { row: headerRowNumber, column: 1 },
        to: { row: headerRowNumber + t.rows.length, column: t.columns.length },
      };
    }
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
