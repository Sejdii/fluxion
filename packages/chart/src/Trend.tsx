import type { CSSProperties } from 'react';
import { bandOf, linePath, xOf, yOf, type Frame, type Point } from '#src/geometry.ts';
import type { ChartSpan, ChartTrend, ChartTrendEnd, Layers } from '#src/types.ts';

const LABEL_TOP = 0.4;
const VALUE_TOP = 1.7;
const LINE_HEIGHT_PX = 16;
const ARROW_HEAD = 16;
const ARROW_SPREAD = 0.45;
const SMOOTHED_WEIGHT = 5;
const ZONE_INSET = 4;

export const ZONE_HEAD_PX = 3 * LINE_HEIGHT_PX;

interface TrendProps {
  trend: ChartTrend;
  count: number;
  frame: Frame;
  max: number;
  format(value: number | null): string;
}

function delay(seconds: number): CSSProperties {
  return { '--d': `${seconds}s` } as CSSProperties;
}

function edgesOf({ count, frame }: TrendProps, span: ChartSpan): [number, number] {
  const band = bandOf(frame, count);
  return [xOf(frame, count, span.from) - band / 2, xOf(frame, count, span.to) + band / 2];
}

function ZoneHead({ middle, top, label, value }: { middle: number; top: number; label: string; value: string }) {
  return (
    <>
      <text className="trend-zone-label" x={middle} y={top + LINE_HEIGHT_PX * (1 + LABEL_TOP)} textAnchor="middle">
        {label}
      </text>
      <text className="trend-zone-value" x={middle} y={top + LINE_HEIGHT_PX * (1 + VALUE_TOP)} textAnchor="middle">
        {value}
      </text>
    </>
  );
}

function Zone({ end, strong, wait, ...props }: TrendProps & { end: ChartTrendEnd; strong: boolean; wait: number }) {
  const { frame, max, format } = props;
  const [left, right] = edgesOf(props, end);
  const middle = (left + right) / 2;
  const level = yOf(frame, max, end.value);
  const baseline = frame.height - frame.bottom;
  return (
    <g className={strong ? 'trend-zone strong fade' : 'trend-zone fade'} style={delay(wait)}>
      <rect
        className="trend-zone-area"
        x={left}
        y={frame.top - ZONE_HEAD_PX}
        width={right - left}
        height={baseline - frame.top + ZONE_HEAD_PX}
        rx={10}
      />
      <ZoneHead middle={middle} top={frame.top - ZONE_HEAD_PX} label={end.label} value={format(end.value)} />
      <path className="trend-zone-level" d={`M${left + ZONE_INSET} ${level} L${right - ZONE_INSET} ${level}`} />
    </g>
  );
}

function Zones(props: TrendProps) {
  const { first, last, fit } = props.trend;
  if (!first || !last) return null;
  return (
    <>
      <Zone {...props} end={first} strong={false} wait={0.2} />
      <Zone {...props} end={last} strong={fit !== undefined} wait={1.1} />
    </>
  );
}

function Arrow({ trend, count, frame, max }: TrendProps) {
  if (!trend.fit) return null;
  const at = ({ index, value }: { index: number; value: number }): Point => ({
    x: xOf(frame, count, index),
    y: yOf(frame, max, value),
  });
  const start = at(trend.fit.from);
  const end = at(trend.fit.to);
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const wing = (turn: number): string =>
    `${end.x - ARROW_HEAD * Math.cos(angle + turn)} ${end.y - ARROW_HEAD * Math.sin(angle + turn)}`;
  return (
    <g className="trend-arrow fade" style={delay(1.6)}>
      <path className="trend-arrow-shaft" d={linePath([start, end])} />
      <path className="trend-arrow-head" d={`M${end.x} ${end.y} L${wing(ARROW_SPREAD)} L${wing(-ARROW_SPREAD)} Z`} />
    </g>
  );
}

function runsOf(values: (number | null)[]): number[][] {
  const result: number[][] = [];
  values.forEach((value, index) => {
    const last = result[result.length - 1];
    if (value === null) result.push([]);
    else if (last) last.push(index);
    else result.push([index]);
  });
  return result.filter((run) => run.length > 1);
}

function Smoothed({ trend, count, frame, max }: TrendProps) {
  return runsOf(trend.smoothed).map((run) => (
    <path
      key={run[0]}
      className="smoothed draw"
      d={linePath(
        run.map((index) => ({ x: xOf(frame, count, index), y: yOf(frame, max, trend.smoothed[index] ?? 0) })),
      )}
      pathLength={1}
      fill="none"
      strokeWidth={SMOOTHED_WEIGHT}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ));
}

function Steps(props: TrendProps) {
  const { trend, frame, max, format } = props;
  const baseline = frame.height - frame.bottom;
  return trend.steps.map((step, index) => {
    const [left, right] = edgesOf(props, step);
    const level = yOf(frame, max, step.value);
    return (
      <g key={step.from} className="step fade" style={delay(0.3 + index * 0.25)}>
        <rect
          className="step-area"
          x={left + ZONE_INSET}
          y={level}
          width={right - left - 2 * ZONE_INSET}
          height={baseline - level}
        />
        <path className="step-level" d={`M${left + ZONE_INSET} ${level} L${right - ZONE_INSET} ${level}`} />
        <text className="step-value" x={(left + right) / 2} y={baseline - LINE_HEIGHT_PX / 2} textAnchor="middle">
          {format(step.value)}
        </text>
      </g>
    );
  });
}

export function TrendBehind({ layers, ...props }: TrendProps & { layers: Layers }) {
  return (
    <>
      {layers.ends ? <Zones {...props} /> : null}
      {layers.steps ? <Steps {...props} /> : null}
    </>
  );
}

export function TrendInFront({ layers, ...props }: TrendProps & { layers: Layers }) {
  return (
    <>
      {layers.smoothed ? (
        <g className={layers.arrow && props.trend.fit ? 'smoothing behind' : 'smoothing'}>
          <Smoothed {...props} />
        </g>
      ) : null}
      {layers.arrow ? <Arrow {...props} /> : null}
    </>
  );
}

export function trendCaptionsOf(layers: Layers): string[] {
  return [
    layers.ends ? 'Zones: the ends the trend compares' : null,
    layers.arrow ? 'Arrow: direction over the range, drawn only for a clear trend' : null,
    layers.smoothed ? 'Soft line: rolling median' : null,
    layers.steps ? 'Steps: median of each quarter' : null,
  ].filter((caption): caption is string => caption !== null);
}

export function trendTopOf(trend: ChartTrend | undefined, layers: Layers): number {
  return trend && layers.ends && trend.first ? ZONE_HEAD_PX : 0;
}

export function trendPeakOf(trend: ChartTrend | undefined): number {
  return trend?.fit ? Math.max(trend.fit.from.value, trend.fit.to.value) : 0;
}
