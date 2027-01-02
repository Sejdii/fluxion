import type { CSSProperties } from 'react';
import { bandOf, xOf, yOf, type Frame } from '#src/geometry.ts';
import type { ChartPeriod, ChartSegment } from '#src/types.ts';

const BAR_FILL = 0.68;
const SEGMENT_GAP = 2;
const CORNER = 4;
const LABEL_BAND_PX = 30;
const LABEL_LIFT = 6;
const DIMMED_OPACITY = 0.18;

interface StackedBarsProps {
  periods: ChartPeriod[];
  frame: Frame;
  max: number;
  format(value: number | null): string;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function segmentPath({ x, y, width, height }: Box, radius: number): string {
  const corner = Math.min(radius, height);
  return [
    `M${x} ${y + height}`,
    `V${y + corner}`,
    `Q${x} ${y} ${x + corner} ${y}`,
    `H${x + width - corner}`,
    `Q${x + width} ${y} ${x + width} ${y + corner}`,
    `V${y + height}Z`,
  ].join(' ');
}

interface Place {
  frame: Frame;
  max: number;
  x: number;
  width: number;
}

function boxesOf(segments: ChartSegment[], { frame, max, x, width }: Place) {
  let total = 0;
  return segments
    .filter(({ value }) => value > 0)
    .map((segment, index) => {
      const bottom = yOf(frame, max, total) - (index === 0 ? 0 : SEGMENT_GAP);
      total += segment.value;
      const top = yOf(frame, max, total);
      return { segment, box: { x, y: Math.min(top, bottom - 1), width, height: Math.max(1, bottom - top) } };
    });
}

function paintOf(color: string, inProgress: boolean) {
  return inProgress ? { fill: color, fillOpacity: 0.15, stroke: color, strokeDasharray: '4 3' } : { fill: color };
}

function Column({ period, index, count, frame, max }: StackedBarsProps & ColumnPlace) {
  const width = bandOf(frame, count) * BAR_FILL;
  const boxes = boxesOf(period.segments ?? [], { frame, max, x: xOf(frame, count, index) - width / 2, width });
  return (
    <g className="grow" style={{ '--d': `${(index / count) * 0.6}s` } as CSSProperties}>
      {boxes.map(({ segment, box }, at) => (
        <path
          key={segment.name}
          className="stack-segment"
          data-segment={segment.name}
          d={segmentPath(box, at === boxes.length - 1 ? Math.min(CORNER, width / 4) : 0)}
          {...paintOf(segment.color, period.inProgress)}
          opacity={segment.dimmed ? DIMMED_OPACITY : undefined}
        />
      ))}
    </g>
  );
}

interface ColumnPlace {
  period: ChartPeriod;
  index: number;
  count: number;
}

function Totals({ periods, frame, max, format }: StackedBarsProps) {
  if (bandOf(frame, periods.length) <= LABEL_BAND_PX) return null;
  return periods.map((period, index) => {
    const total = period.median;
    return total ? (
      <text
        key={period.period}
        className="value-label fade"
        x={xOf(frame, periods.length, index)}
        y={yOf(frame, max, total) - LABEL_LIFT}
        textAnchor="middle"
      >
        {format(total)}
      </text>
    ) : null;
  });
}

export function StackedBars(props: StackedBarsProps) {
  return (
    <>
      {props.periods.map((period, index) => (
        <Column key={period.period} {...props} period={period} index={index} count={props.periods.length} />
      ))}
      <Totals {...props} />
    </>
  );
}
