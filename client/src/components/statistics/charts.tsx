import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/*
 * Single-series charts (no legend: the title names the series).
 * Series colour validated against the dark surface (#121923): passes
 * lightness band, chroma floor and 3:1 contrast. Text uses text tokens only.
 */
const SERIES = '#3987e5';
const GRID = '#273449';
const AXIS_TEXT = '#94a3b8';
const SURFACE = '#121923';

export interface ChartPoint {
  key: string;
  /** Axis label */
  label: string;
  /** Tooltip heading */
  detail: string;
  value: number | null;
}

/** Props Recharts injects into a custom `content` element. */
interface InjectedTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
  statLabel: string;
}

function ChartTooltip({ active, payload, statLabel }: InjectedTooltipProps) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="border border-court-border-strong bg-court-bg px-3 py-2 text-xs shadow-xl shadow-black/40">
      <div className="text-court-muted">{p.detail}</div>
      <div className="mt-0.5 font-semibold text-court-text tabular">
        {statLabel}: {p.value === null ? '—' : p.value}
      </div>
    </div>
  );
}

const axisProps = {
  stroke: GRID,
  tick: { fill: AXIS_TEXT, fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: GRID },
} as const;

/** Per-game columns (e.g. points in each game, oldest → newest). */
export function GameColumns({ data, statLabel, height = 220 }: { data: ChartPoint[]; statLabel: string; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
          <YAxis {...axisProps} allowDecimals={false} width={44} />
          <Tooltip cursor={{ fill: 'rgba(148,163,184,0.08)' }} content={<ChartTooltip statLabel={statLabel} />} />
          <Bar dataKey="value" fill={SERIES} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Season-over-season trend line with ringed markers. */
export function SeasonTrend({ data, statLabel, height = 220 }: { data: ChartPoint[]; statLabel: string; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={20} />
          <YAxis {...axisProps} width={44} />
          <Tooltip cursor={{ stroke: AXIS_TEXT, strokeWidth: 1 }} content={<ChartTooltip statLabel={statLabel} />} />
          <Line
            type="linear"
            dataKey="value"
            stroke={SERIES}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{ r: 4, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
