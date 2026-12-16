/**
 * Chart primitives for the KPI screens: plain server-rendered SVG, no client
 * JavaScript and no charting dependency.
 *
 * The palette is brand green first, then four hues validated together for
 * colour-blind separation on a white surface. Two of them fall below 3:1
 * contrast against white, so every chart here also ships direct labels and a
 * table view; identity never rests on colour alone.
 */

const SURFACE = "#ffffff";
const GRID = "#dde5e0"; // --color-line, one step off the surface
const TEXT = "#45506b"; // --color-slate-body
const TEXT_STRONG = "#1e2a54"; // --color-navy

export const SERIES_COLORS = [
  "#018f55", // brand green
  "#257de0", // blue
  "#f47230", // orange
  "#6a4ce2", // violet
  "#ee7fac", // magenta
] as const;

/** Reserved status colours; never reused as a series hue. */
export const STATUS_COLORS = {
  good: "#0aac23",
  warning: "#fbb315",
  serious: "#f18a59",
  critical: "#dc3c3d",
} as const;

/**
 * Donut rings are cyclic, so the last slice touches the first and the whole
 * loop has to separate. These two orderings were each checked against the
 * colour-blindness and contrast gates, including the wrap-around pair. Amber
 * sits below 3:1 on white in both, which is why every donut here ships a
 * labelled list of values beside it rather than relying on the ring.
 */
export const CASE_STATUS_COLORS = {
  assigned: "#257de0",
  ongoing: "#f2a600",
  completed: "#018f55",
  overdue: "#dc3c3d",
} as const;

export const ISSUE_SOURCE_COLORS = {
  approval: "#257de0",
  case: "#dc3c3d",
  ticket: "#f2a600",
  enquiry: "#018f55",
} as const;

export interface Series {
  name: string;
  color: string;
  values: number[];
}

/**
 * Axis ticks on clean numbers. Zero is always on the scale, and a series that
 * goes negative (a month that spent more than it billed) extends the axis
 * below the baseline rather than being clipped.
 */
function niceScale(values: number[]): { ticks: number[]; min: number; max: number } {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const range = hi - lo || 1;
  const raw = range / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const rough = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  // Counts get whole-number ticks: a 0.5 step renders as 0, 1, 1, 2, 2.
  const wholeNumbers = values.every((v) => Number.isInteger(v));
  const step = wholeNumbers ? Math.max(1, Math.round(rough)) : rough;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  // Rounded on the way out: repeated addition of a fractional step drifts.
  for (let i = 0; min + i * step <= max + step / 2; i += 1) {
    ticks.push(Number((min + i * step).toPrecision(12)));
  }
  return { ticks, min, max: max === min ? min + step : max };
}

function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 10_000) return `${Math.round(n / 1000)}K`;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/**
 * One unit style for the whole axis, chosen from its range: an axis reaching
 * 20K must not read 0, 5000, 10K, 15K, 20K.
 */
function axisFormatter(min: number, max: number): (n: number) => string {
  const reach = Math.max(Math.abs(min), Math.abs(max));
  if (reach >= 1_000_000) return (n) => (n === 0 ? "0" : `${(n / 1_000_000).toFixed(1)}M`);
  if (reach >= 10_000) return (n) => (n === 0 ? "0" : `${Math.round(n / 1000)}K`);
  return compact;
}

/**
 * A column from the zero line to its value: rounded at the data end, square at
 * the baseline. yZero and yValue are both screen coordinates, so a negative
 * value simply hangs below the line and is rounded at its bottom.
 */
function barPath(x: number, w: number, yZero: number, yValue: number): string {
  const h = Math.abs(yValue - yZero);
  if (h < 0.5) return "";
  const r = Math.min(4, w / 2, h);
  if (yValue <= yZero) {
    const top = yValue;
    return `M${x},${yZero} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${yZero} Z`;
  }
  const bottom = yValue;
  return `M${x},${yZero} V${bottom - r} Q${x},${bottom} ${x + r},${bottom} H${x + w - r} Q${x + w},${bottom} ${x + w},${bottom - r} V${yZero} Z`;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
      {series.map((s) => (
        <li key={s.name} className="flex items-center gap-2 text-xs font-medium text-slate-body">
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 rounded-sm"
            style={{ background: s.color }}
          />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/** The table behind every chart: the accessible route to the same numbers. */
function DataTable({
  labels,
  series,
  unitLabel,
  format,
}: {
  labels: string[];
  series: Series[];
  unitLabel: string;
  format: (n: number) => string;
}) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-slate-body hover:text-brand">
        View as table
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line text-slate-body">
            <tr>
              <th className="py-1.5 pr-3 font-semibold">{unitLabel}</th>
              {series.map((s) => (
                <th key={s.name} className="py-1.5 pr-3 font-semibold">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {labels.map((label, i) => (
              <tr key={label}>
                <td className="py-1.5 pr-3 text-slate-body">{label}</td>
                {series.map((s) => (
                  <td key={s.name} className="py-1.5 pr-3 text-navy">
                    {format(s.values[i] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-white p-6">
      <h2 className="font-semibold text-navy">{title}</h2>
      {subtitle ? <p className="mt-1 text-sm text-slate-body">{subtitle}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * Grouped columns. Adjacent bars are separated by a 2px gap in the surface
 * colour rather than a stroke, and only the tallest column is labelled so the
 * plot does not turn into a wall of numbers.
 */
export function ColumnChart({
  labels,
  series,
  unitLabel = "Period",
  format = compact,
  height = 220,
}: {
  labels: string[];
  series: Series[];
  unitLabel?: string;
  format?: (n: number) => string;
  height?: number;
}) {
  const W = 640;
  const padL = 54;
  const padR = 18;
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = height - padT - padB;

  const { ticks, min, max } = niceScale(series.flatMap((s) => s.values));
  const axisFormat = axisFormatter(min, max);
  const y = (v: number) => padT + plotH - ((v - min) / (max - min)) * plotH;
  const yZero = y(0);

  const band = plotW / Math.max(labels.length, 1);
  const gap = 2;
  const barW = Math.min(24, (band - 14 - gap * (series.length - 1)) / series.length);

  // Label only the single highest column, so the direct label keeps working.
  const peak = series.reduce(
    (best, s, si) =>
      s.values.reduce((b, v, i) => (v > b.v ? { s: si, i, v } : b), best),
    { s: -1, i: -1, v: -Infinity },
  );

  const showEveryLabel = labels.length <= 14;

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${series.map((s) => s.name).join(", ")} by ${unitLabel.toLowerCase()}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill={TEXT}>
              {axisFormat(t)}
            </text>
          </g>
        ))}

        {labels.map((label, i) => {
          const groupW = barW * series.length + gap * (series.length - 1);
          const x0 = padL + band * i + (band - groupW) / 2;
          return (
            <g key={label}>
              {series.map((s, si) => {
                const v = s.values[i] ?? 0;
                const x = x0 + si * (barW + gap);
                const d = barPath(x, barW, yZero, y(v));
                const isPeak = peak.s === si && peak.i === i;
                return (
                  <g key={s.name}>
                    {d ? <path d={d} fill={s.color} /> : null}
                    <title>{`${label} ${s.name}: ${format(v)}`}</title>
                    {isPeak && v !== 0 ? (
                      <text
                        x={x + barW / 2}
                        y={v >= 0 ? y(v) - 6 : y(v) + 14}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="600"
                        fill={TEXT_STRONG}
                      >
                        {axisFormat(v)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {showEveryLabel || i % 2 === 0 ? (
                <text
                  x={padL + band * i + band / 2}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="12"
                  fill={TEXT}
                >
                  {label}
                </text>
              ) : null}
            </g>
          );
        })}

        <line x1={padL} x2={W - padR} y1={yZero} y2={yZero} stroke={GRID} strokeWidth="1" />
      </svg>
      <Legend series={series} />
      <DataTable labels={labels} series={series} unitLabel={unitLabel} format={format} />
    </>
  );
}

/** A time series: 2px lines, end markers ringed in the surface colour. */
export function LineChart({
  labels,
  series,
  unitLabel = "Period",
  format = compact,
  height = 220,
}: {
  labels: string[];
  series: Series[];
  unitLabel?: string;
  format?: (n: number) => string;
  height?: number;
}) {
  const W = 640;
  const padL = 54;
  const padR = 46; // room for the end label
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = height - padT - padB;

  const { ticks, min, max } = niceScale(series.flatMap((s) => s.values));
  const axisFormat = axisFormatter(min, max);
  const y = (v: number) => padT + plotH - ((v - min) / (max - min)) * plotH;
  const x = (i: number) =>
    labels.length === 1 ? padL + plotW / 2 : padL + (plotW / (labels.length - 1)) * i;

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${series.map((s) => s.name).join(", ")} over ${unitLabel.toLowerCase()}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill={TEXT}>
              {axisFormat(t)}
            </text>
          </g>
        ))}

        {series.map((s) => {
          const points = s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
          const lastIndex = s.values.length - 1;
          return (
            <g key={s.name}>
              <polyline
                points={points}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((v, i) => (
                <circle
                  key={`${s.name}-${i}`}
                  cx={x(i)}
                  cy={y(v)}
                  r="4"
                  fill={s.color}
                  stroke={SURFACE}
                  strokeWidth="2"
                >
                  <title>{`${labels[i]} ${s.name}: ${format(v)}`}</title>
                </circle>
              ))}
              {lastIndex >= 0 ? (
                <text
                  x={x(lastIndex) + 10}
                  y={y(s.values[lastIndex]) + 4}
                  fontSize="12"
                  fontWeight="600"
                  fill={TEXT_STRONG}
                >
                  {axisFormat(s.values[lastIndex])}
                </text>
              ) : null}
            </g>
          );
        })}

        {labels.map((label, i) =>
          labels.length <= 14 || i % 2 === 0 ? (
            <text
              key={label}
              x={x(i)}
              y={height - 12}
              textAnchor="middle"
              fontSize="12"
              fill={TEXT}
            >
              {label}
            </text>
          ) : null,
        )}
      </svg>
      <Legend series={series} />
      <DataTable labels={labels} series={series} unitLabel={unitLabel} format={format} />
    </>
  );
}

export interface Slice {
  label: string;
  value: number;
  color: string;
}

function polar(cx: number, cy: number, r: number, angle: number) {
  const a = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

/**
 * A donut for a part-to-whole split of a handful of categories. Slices are
 * separated by a surface-coloured stroke, and every slice is named with its
 * count beside the chart, so the colours are a cue rather than the message.
 */
export function DonutChart({
  slices,
  centerValue,
  centerLabel,
}: {
  slices: Slice[];
  centerValue: string;
  centerLabel: string;
}) {
  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const outer = 88;
  const inner = 56;
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  const visible = slices.filter((s) => s.value > 0);
  const arcs = visible.map((s, i) => {
    const before = visible.slice(0, i).reduce((sum, p) => sum + p.value, 0);
    const start = total > 0 ? (before / total) * 360 : 0;
    const sweep = total > 0 ? (s.value / total) * 360 : 0;
    // A full circle cannot be drawn as a single arc; nudge it closed.
    const end = start + (sweep >= 360 ? 359.99 : sweep);
    const p1 = polar(cx, cy, outer, start);
    const p2 = polar(cx, cy, outer, end);
    const p3 = polar(cx, cy, inner, end);
    const p4 = polar(cx, cy, inner, start);
    const large = sweep > 180 ? 1 : 0;
    return {
      ...s,
      d: `M${p1.x},${p1.y} A${outer},${outer} 0 ${large} 1 ${p2.x},${p2.y} L${p3.x},${p3.y} A${inner},${inner} 0 ${large} 0 ${p4.x},${p4.y} Z`,
    };
  });

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-44 w-44 shrink-0"
        role="img"
        aria-label={`${centerLabel}: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}
      >
        {arcs.length === 0 ? (
          <circle cx={cx} cy={cy} r={(outer + inner) / 2} fill="none" stroke={GRID} strokeWidth={outer - inner} />
        ) : (
          arcs.map((a) => (
            <path key={a.label} d={a.d} fill={a.color} stroke={SURFACE} strokeWidth="2">
              <title>{`${a.label}: ${a.value}`}</title>
            </path>
          ))
        )}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fontSize="30"
          fontWeight="700"
          fill={TEXT_STRONG}
        >
          {centerValue}
        </text>
        <text x={cx} y={cy + 18} textAnchor="middle" fontSize="11" fill={TEXT}>
          {centerLabel}
        </text>
      </svg>

      <ul className="min-w-[10rem] flex-1 space-y-2">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-slate-body">
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ background: s.color }}
              />
              {s.label}
            </span>
            <span className="font-semibold text-navy">
              {s.value}
              {total > 0 ? (
                <span className="ml-1.5 text-xs font-normal text-slate-body">
                  {Math.round((s.value / total) * 100)}%
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A labelled horizontal bar list, for rankings such as cases per officer. */
export function BarList({
  rows,
  format = compact,
  color = SERIES_COLORS[0],
  emptyLabel = "Nothing to show yet.",
}: {
  rows: Array<{ label: string; value: number; hint?: string }>;
  format?: (n: number) => string;
  color?: string;
  emptyLabel?: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-slate-body">{emptyLabel}</p>;
  }
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-slate-body">{r.label}</span>
            <span className="shrink-0 font-semibold text-navy">
              {format(r.value)}
              {r.hint ? (
                <span className="ml-2 text-xs font-normal text-slate-body">{r.hint}</span>
              ) : null}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-mist">
            <div
              className="h-full rounded-sm"
              style={{ width: `${Math.max((r.value / max) * 100, r.value > 0 ? 2 : 0)}%`, background: color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
