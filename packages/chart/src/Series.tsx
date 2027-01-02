import type { CSSProperties } from 'react';
import { Bars } from '#src/Bars.tsx';
import { hasMedian, linePath, runs, settled, xOf, yOf, type Frame, type Point } from '#src/geometry.ts';
import { hasValueLabels } from '#src/labels.ts';
import { StackedBars } from '#src/StackedBars.tsx';
import type { ChartPeriod } from '#src/types.ts';

const WIDE_PX = 600;
const LINE_WEIGHT = 4;
const DOT_RADIUS = 6;
const NARROW_DOT_RADIUS = 4;
const LABEL_LIFT = 14;
const BAR_FILL = 0.68;

export interface SeriesProps {
  periods: ChartPeriod[];
  frame: Frame;
  max: number;
  glowId: string;
  format(value: number | null): string;
}

function delay(index: number, count: number, start = 0.2): CSSProperties {
  return { '--d': `${start + (index / count) * 1.1}s` } as CSSProperties;
}

function pointsOf({ periods, frame, max }: SeriesProps, indexes: number[]): Point[] {
  return indexes.map((index) => ({
    x: xOf(frame, periods.length, index),
    y: yOf(frame, max, periods[index]?.median ?? 0),
  }));
}

function Glow({ points, frame, glowId }: { points: Point[]; frame: Frame; glowId: string }) {
  const baseline = frame.height - frame.bottom;
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 2) return null;
  return (
    <path
      className="glow fade"
      d={`${linePath(points)} L${last.x.toFixed(1)} ${baseline} L${first.x.toFixed(1)} ${baseline} Z`}
      fill={`url(#${glowId})`}
    />
  );
}

function MedianLine({ points, frame }: { points: Point[]; frame: Frame }) {
  if (points.length < 2) return null;
  return (
    <path
      className="median draw"
      d={linePath(points)}
      pathLength={1}
      fill="none"
      stroke="var(--accent)"
      strokeWidth={frame.width < WIDE_PX ? LINE_WEIGHT * 0.75 : LINE_WEIGHT}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  );
}

function PendingLine({ points }: { points: Point[] }) {
  if (points.length < 2) return null;
  return (
    <path
      className="in-progress"
      d={linePath(points)}
      fill="none"
      stroke="var(--accent)"
      strokeWidth={LINE_WEIGHT * 0.6}
      strokeDasharray="4 3"
    />
  );
}

function Run({ run, ...props }: { run: number[] } & SeriesProps) {
  const { solid, pending } = settled(run, props.periods);
  const points = pointsOf(props, solid);
  return (
    <>
      <Glow points={points} frame={props.frame} glowId={props.glowId} />
      <MedianLine points={points} frame={props.frame} />
      <PendingLine points={pointsOf(props, pending)} />
    </>
  );
}

function Comet(props: SeriesProps) {
  const longest = runs(props.periods, hasMedian)
    .map((run) => settled(run, props.periods).solid)
    .reduce<number[]>((best, run) => (run.length > best.length ? run : best), []);
  if (longest.length < 2) return null;
  return (
    <circle className="comet" r={DOT_RADIUS * 0.8} fill="#fff">
      <animateMotion dur="4.5s" repeatCount="indefinite" path={linePath(pointsOf(props, longest))} />
    </circle>
  );
}

function Dots(props: SeriesProps) {
  const { periods, frame, max } = props;
  const radius = frame.width < WIDE_PX ? NARROW_DOT_RADIUS : DOT_RADIUS;
  return periods.map((period, index) =>
    hasMedian(period) ? (
      <circle
        key={period.period}
        className={period.inProgress || period.lowSample ? 'dot hollow pop' : 'dot pop'}
        style={delay(index, periods.length)}
        cx={xOf(frame, periods.length, index)}
        cy={yOf(frame, max, period.median ?? 0)}
        r={radius}
      />
    ) : null,
  );
}

function ValueLabels({ periods, frame, max, format }: SeriesProps) {
  if (frame.width < WIDE_PX || !periods.every((period) => hasValueLabels(period.period))) return null;
  return periods.map((period, index) =>
    hasMedian(period) ? (
      <text
        key={period.period}
        className="value-label fade"
        style={delay(index, periods.length)}
        x={xOf(frame, periods.length, index)}
        y={yOf(frame, max, period.median ?? 0) - LABEL_LIFT}
        textAnchor="middle"
      >
        {format(period.median)}
      </text>
    ) : null,
  );
}

function LowSampleTags({ periods, frame, max }: SeriesProps) {
  return periods.map((period, index) =>
    period.lowSample && hasMedian(period) ? (
      <text
        key={period.period}
        className="tag fade"
        x={xOf(frame, periods.length, index)}
        y={yOf(frame, max, period.median ?? 0) + LABEL_LIFT * 1.8}
        textAnchor="middle"
      >
        low n
      </text>
    ) : null,
  );
}

export function LineSeries(props: SeriesProps) {
  return (
    <>
      {runs(props.periods, hasMedian).map((run) => (
        <Run key={run[0]} run={run} {...props} />
      ))}
      <Comet {...props} />
      <Dots {...props} />
      <ValueLabels {...props} />
      <LowSampleTags {...props} />
    </>
  );
}

export function BarSeries(props: SeriesProps) {
  if (props.periods.some((period) => period.segments)) return <StackedBars {...props} />;
  return (
    <>
      <Bars
        periods={props.periods}
        frame={props.frame}
        max={props.max}
        pick={(period) => period.median ?? 0}
        className="count-bar grow"
        ratio={BAR_FILL}
      />
      <ValueLabels {...props} />
    </>
  );
}
