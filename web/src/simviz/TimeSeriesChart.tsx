export interface ReferenceLine {
  value: number;
  label: string;
}

export interface TimeSeriesChartProps {
  /** Step function as [t, value] pairs (e.g. `numberInSystem(trace)`). */
  steps: [number, number][];
  /** Draw the series up to this time only. */
  t: number;
  horizon: number;
  yLabel?: string;
  xLabel?: string;
  /** A horizontal line, e.g. the theoretical L for comparison. */
  reference?: ReferenceLine;
  height?: number;
}

const W = 640;
const M = { top: 16, right: 16, bottom: 42, left: 52 };

/** A step chart that grows as the clock advances. The y axis is fixed from the whole run, so it doesn't jump. */
export function TimeSeriesChart({ steps, t, horizon, yLabel = 'number in system', xLabel = 'time', reference, height = 220 }: TimeSeriesChartProps) {
  const innerW = W - M.left - M.right;
  const innerH = height - M.top - M.bottom;
  const yMax = Math.max(1, ...steps.map(([, v]) => v), reference ? reference.value * 1.1 : 0);
  const x = (v: number) => M.left + (v / horizon) * innerW;
  const y = (v: number) => M.top + innerH - (v / yMax) * innerH;

  let d = '';
  for (let i = 0; i < steps.length && steps[i][0] <= t; i++) {
    const [t0, v] = steps[i];
    const t1 = Math.min(i + 1 < steps.length ? steps[i + 1][0] : horizon, t);
    d += `${i === 0 ? 'M' : 'L'} ${x(t0)} ${y(v)} H ${x(t1)} `;
  }

  const yTicks = niceTicks(yMax);
  const xTicks = niceTicks(horizon);
  return (
    <svg className="simviz-chart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`${yLabel} over ${xLabel}`}>
      {yTicks.map((v) => (
        <g key={`y${v}`}>
          <line className="simviz-grid" x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} />
          <text className="simviz-tick" x={M.left - 6} y={y(v)} dy="0.32em" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {xTicks.map((v) => (
        <text key={`x${v}`} className="simviz-tick" x={x(v)} y={height - M.bottom + 20} textAnchor="middle">
          {v}
        </text>
      ))}
      <text className="simviz-axis" x={M.left + innerW / 2} y={height - 4} textAnchor="middle">
        {xLabel}
      </text>
      <text className="simviz-axis" transform={`translate(14 ${M.top + innerH / 2}) rotate(-90)`} textAnchor="middle">
        {yLabel}
      </text>
      {reference && (
        <g>
          <line className="simviz-reference" x1={M.left} x2={W - M.right} y1={y(reference.value)} y2={y(reference.value)} />
          <text className="simviz-reference-label" x={W - M.right} y={y(reference.value) - 6} textAnchor="end">
            {reference.label}
          </text>
        </g>
      )}
      <path className="simviz-series" d={d} />
    </svg>
  );
}

/** About five round tick values from 0 to max. */
function niceTicks(max: number): number[] {
  const raw = max / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(Number(v.toPrecision(6)));
  return ticks;
}
