import { partialLabelOf } from '../format.js';
import { Bars } from './Bars.js';
import type { Frame } from './geometry.js';
import { P90Bands } from './Lines.js';
import type { ChartPeriod, Layers } from './types.js';

const COUNT_SHARE = 0.3;
const COMMENT_BAR_FILL = 0.3;
const P90_WEIGHT = 2;

interface BehindProps {
  periods: ChartPeriod[];
  frame: Frame;
  max: number;
  layers: Layers;
}

function countsFrame(frame: Frame): Frame {
  const baseline = frame.height - frame.bottom;
  return { ...frame, top: baseline - (baseline - frame.top) * COUNT_SHARE };
}

function biggest(periods: ChartPeriod[], pick: (period: ChartPeriod) => number): number {
  return Math.max(1, ...periods.map(pick));
}

const countOf = (period: ChartPeriod): number => (period.noCountedDays ? 0 : period.n);
const commentTotalOf = (period: ChartPeriod): number => period.commentTotal ?? 0;

export function Behind({ periods, frame, max, layers }: BehindProps) {
  const counts = countsFrame(frame);
  return (
    <>
      {layers.counts ? (
        <Bars periods={periods} frame={counts} max={biggest(periods, countOf)} pick={countOf} className="n-bar grow" />
      ) : null}
      {layers.commentTotals ? (
        <Bars
          periods={periods}
          frame={counts}
          max={biggest(periods, commentTotalOf)}
          pick={commentTotalOf}
          className="comment-bar grow"
          ratio={COMMENT_BAR_FILL}
        />
      ) : null}
      {layers.p90 ? <P90Bands periods={periods} frame={frame} max={max} weight={P90_WEIGHT} /> : null}
    </>
  );
}

export function captionsOf(layers: Layers, partial: boolean, unit?: string): string[] {
  return [
    layers.counts ? 'Bars: merged PRs (n)' : null,
    layers.commentTotals ? `${layers.counts ? 'Thin bars' : 'Bars'}: total comments` : null,
    layers.p90 ? 'Band: median to p90' : null,
    partial ? `Shaded: ${partialLabelOf(unit)}` : null,
  ].filter((caption): caption is string => caption !== null);
}
