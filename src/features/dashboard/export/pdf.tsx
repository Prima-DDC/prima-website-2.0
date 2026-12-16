/* eslint-disable jsx-a11y/alt-text -- @react-pdf Image has no alt prop */
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { KpiReport } from "../report";

const BRAND = "#018f55";
const BRAND_DARK = "#00492b";
const NAVY = "#1e2a54";
const SLATE = "#45506b";
const LINE = "#dde5e0";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9.5,
    color: SLATE,
    paddingTop: 40,
    paddingHorizontal: 40,
    paddingBottom: 56,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: BRAND,
    paddingBottom: 12,
    marginBottom: 18,
  },
  logo: { width: 54, height: 54, objectFit: "contain" },
  orgBlock: { textAlign: "right" },
  orgName: { fontSize: 11, fontFamily: "Helvetica-Bold", color: NAVY },
  orgMeta: { fontSize: 8, color: SLATE, marginTop: 2 },
  title: { fontSize: 17, fontFamily: "Helvetica-Bold", color: NAVY },
  intro: { marginTop: 6, fontSize: 9.5, lineHeight: 1.45 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 14 },
  stat: {
    width: "50%",
    paddingVertical: 6,
    paddingRight: 12,
  },
  statLabel: {
    fontSize: 7.5,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    color: BRAND_DARK,
    fontFamily: "Helvetica-Bold",
  },
  statValue: { fontSize: 14, fontFamily: "Helvetica-Bold", color: NAVY, marginTop: 2 },
  statHint: { fontSize: 8, marginTop: 1 },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: NAVY,
    marginTop: 18,
    marginBottom: 2,
  },
  sectionNote: { fontSize: 8.5, marginBottom: 6 },
  table: { borderWidth: 1, borderColor: LINE, marginTop: 4 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: LINE },
  th: {
    padding: 5,
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    color: "#ffffff",
    backgroundColor: NAVY,
  },
  td: { padding: 5, fontSize: 8.5, color: SLATE },
  empty: { padding: 8, fontSize: 8.5, fontStyle: "italic" },
  notes: { marginTop: 18, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 8 },
  note: { fontSize: 8, marginBottom: 3 },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 40,
    right: 40,
    fontSize: 7.5,
    color: SLATE,
    borderTopWidth: 1,
    borderTopColor: LINE,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
  },
});

function Table({
  columns,
  rows,
}: {
  columns: string[];
  rows: string[][];
}) {
  // The first column carries names, so give it the slack; the rest share.
  const widths = columns.map((_, i) =>
    columns.length === 1 ? "100%" : i === 0 ? `${100 - 70}%` : `${70 / (columns.length - 1)}%`,
  );
  return (
    <View style={styles.table}>
      <View style={styles.tr} fixed>
        {columns.map((c, i) => (
          <Text key={c} style={[styles.th, { width: widths[i] }]}>
            {c}
          </Text>
        ))}
      </View>
      {rows.length === 0 ? (
        <Text style={styles.empty}>Nothing to report.</Text>
      ) : (
        rows.map((row, ri) => (
          <View key={ri} style={styles.tr} wrap={false}>
            {row.map((cell, ci) => (
              <Text key={ci} style={[styles.td, { width: widths[ci] }]}>
                {cell}
              </Text>
            ))}
          </View>
        ))
      )}
    </View>
  );
}

function ReportPdf({ report, logo }: { report: KpiReport; logo: Buffer }) {
  return (
    <Document title={`PRIMA ${report.title}`} author="PRIMA Due Diligence Consult">
      <Page size="A4" style={styles.page}>
        <View style={styles.header} fixed>
          <Image style={styles.logo} src={logo} />
          <View style={styles.orgBlock}>
            <Text style={styles.orgName}>PRIMA Due Diligence Consult</Text>
            <Text style={styles.orgMeta}>Management report, Ghana operations</Text>
            <Text style={styles.orgMeta}>Generated {report.generatedAt}</Text>
          </View>
        </View>

        <Text style={styles.title}>{report.title}</Text>
        <Text style={styles.intro}>{report.intro}</Text>

        <View style={styles.statGrid}>
          {report.stats.map((s) => (
            <View key={s.label} style={styles.stat}>
              <Text style={styles.statLabel}>{s.label}</Text>
              <Text style={styles.statValue}>{s.value}</Text>
              {s.hint ? <Text style={styles.statHint}>{s.hint}</Text> : null}
            </View>
          ))}
        </View>

        {report.tables.map((t) => (
          <View key={t.heading} break={false}>
            <Text style={styles.sectionTitle}>{t.heading}</Text>
            {t.note ? <Text style={styles.sectionNote}>{t.note}</Text> : null}
            <Table columns={t.columns} rows={t.rows} />
          </View>
        ))}

        {report.notes.length > 0 ? (
          <View style={styles.notes}>
            {report.notes.map((note) => (
              <Text key={note} style={styles.note}>
                {note}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>PRIMA Due Diligence Consult, {report.title}</Text>
          <Text
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(report: KpiReport): Promise<Buffer> {
  const logo = readFileSync(path.join(process.cwd(), "public", "logo.png"));
  return renderToBuffer(ReportPdf({ report, logo }));
}
