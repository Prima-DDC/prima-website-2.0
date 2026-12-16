import "server-only";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { KpiReport, ReportTable } from "../report";

const NAVY = "1E2A54";
const BRAND_DARK = "00492B";
const SLATE = "45506B";
const LINE = "DDE5E0";

const cellBorders = {
  top: { style: BorderStyle.SINGLE, size: 2, color: LINE },
  bottom: { style: BorderStyle.SINGLE, size: 2, color: LINE },
  left: { style: BorderStyle.SINGLE, size: 2, color: LINE },
  right: { style: BorderStyle.SINGLE, size: 2, color: LINE },
};

function headerCell(text: string): TableCell {
  return new TableCell({
    borders: cellBorders,
    shading: { fill: NAVY },
    children: [
      new Paragraph({
        children: [new TextRun({ text, bold: true, color: "FFFFFF", size: 16 })],
      }),
    ],
  });
}

function bodyCell(text: string): TableCell {
  return new TableCell({
    borders: cellBorders,
    children: [
      new Paragraph({ children: [new TextRun({ text, color: SLATE, size: 18 })] }),
    ],
  });
}

function table(t: ReportTable): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [
    new Paragraph({
      spacing: { before: 280, after: 80 },
      children: [new TextRun({ text: t.heading, bold: true, color: NAVY, size: 24 })],
    }),
  ];
  if (t.note) {
    blocks.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: t.note, color: SLATE, size: 18, italics: true })],
      }),
    );
  }
  if (t.rows.length === 0) {
    blocks.push(
      new Paragraph({
        children: [new TextRun({ text: "Nothing to report.", color: SLATE, size: 18 })],
      }),
    );
    return blocks;
  }
  blocks.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: t.columns.map(headerCell),
        }),
        ...t.rows.map(
          (row) => new TableRow({ children: row.map((cell) => bodyCell(cell)) }),
        ),
      ],
    }),
  );
  return blocks;
}

/** The same report as a Word document, tables and all. */
export async function renderReportDocx(report: KpiReport): Promise<Buffer> {
  const doc = new Document({
    creator: "PRIMA Due Diligence Consult",
    title: `PRIMA ${report.title}`,
    description: report.intro,
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: "PRIMA Due Diligence Consult, Ghana operations",
                color: SLATE,
                size: 16,
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 120, after: 60 },
            children: [new TextRun({ text: report.title, bold: true, color: NAVY, size: 36 })],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `Generated ${report.generatedAt}`, color: SLATE, size: 16 }),
            ],
          }),
          new Paragraph({
            spacing: { after: 160 },
            children: [new TextRun({ text: report.intro, color: SLATE, size: 20 })],
          }),

          ...report.stats.flatMap((s) => [
            new Paragraph({
              spacing: { before: 100 },
              children: [
                new TextRun({
                  text: s.label.toUpperCase(),
                  bold: true,
                  color: BRAND_DARK,
                  size: 15,
                }),
              ],
            }),
            new Paragraph({
              children: [new TextRun({ text: s.value, bold: true, color: NAVY, size: 28 })],
            }),
            ...(s.hint
              ? [
                  new Paragraph({
                    children: [new TextRun({ text: s.hint, color: SLATE, size: 16 })],
                  }),
                ]
              : []),
          ]),

          ...report.tables.flatMap(table),

          ...(report.notes.length > 0
            ? [
                new Paragraph({
                  spacing: { before: 320, after: 60 },
                  children: [new TextRun({ text: "Notes", bold: true, color: NAVY, size: 22 })],
                }),
                ...report.notes.map(
                  (note) =>
                    new Paragraph({
                      bullet: { level: 0 },
                      children: [new TextRun({ text: note, color: SLATE, size: 18 })],
                    }),
                ),
              ]
            : []),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
