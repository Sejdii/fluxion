import { useId, useState } from 'react';
import { Grid, PeriodLabels } from '#src/Axes.tsx';
import { indexAt, maxOf, PLOT_MARGIN, xOf, type Frame } from '#src/geometry.ts';
import { HoverBands } from '#src/HoverBands.tsx';
import { Behind, captionsOf } from '#src/Layers.tsx';
import { PartialShades } from '#src/Markers.tsx';
import { scaleOf, type Scale } from '#src/scale.ts';
import { SelectionHighlight } from '#src/SelectionHighlight.tsx';
import { BarSeries, LineSeries } from '#src/Series.tsx';
import { Toolbar } from '#src/Toolbar.tsx';
import { Tooltip } from '#src/Tooltip.tsx';
import { TrendBehind, TrendInFront, trendCaptionsOf, trendPeakOf, trendTopOf } from '#src/Trend.tsx';
import type { ChartPeriod, ChartProps, Layers } from '#src/types.ts';
import { useDragSelection, type DragSelection } from '#src/useDragSelection.ts';
import { useSize, type Size } from '#src/useSize.ts';

const DEFAULT_LAYERS: Layers = {
  ends: true,
  arrow: false,
  smoothed: false,
  steps: false,
  p90: false,
  counts: false,
  commentTotals: false,
};

function Glow({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="var(--accent)" stopOpacity={0.28} />
        <stop offset="1" stopColor="var(--accent)" stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

interface DrawingProps extends ChartProps {
  size: Size;
  layers: Layers;
  onHover(index: number | null): void;
  drag: DragSelection;
}

interface BandsProps {
  frame: Frame;
  onHover(index: number | null): void;
  drag: DragSelection;
}

interface HoverProps {
  size: Size;
  layers: Layers;
  hovered: number | null;
}

function frameOf(size: Size, props: ChartProps, layers: Layers): Frame {
  return { ...size, ...PLOT_MARGIN, top: PLOT_MARGIN.top + trendTopOf(props.trend, layers) };
}

function plotScaleOf(props: ChartProps, layers: Layers): Scale {
  const peak = Math.max(maxOf(props.periods, layers.p90), trendPeakOf(props.trend));
  return scaleOf(peak, props.unit, props.dayHours);
}

function Bands({ periods, frame, onHover, selectedPeriod, onSelectPeriod, drag }: ChartProps & BandsProps) {
  const select = onSelectPeriod && ((period: string) => (drag.isDragged() ? undefined : onSelectPeriod(period)));
  return (
    <g onPointerDown={(event) => drag.start(event, (x) => indexAt(frame, periods.length, x))}>
      <HoverBands
        keys={periods.map((period) => period.period)}
        frame={frame}
        onHover={onHover}
        selected={selectedPeriod}
        onSelect={select}
      />
    </g>
  );
}

function DragHighlight({ drag, frame, periods, selection }: ChartProps & { drag: DragSelection; frame: Frame }) {
  if (!drag.selected || !selection) return null;
  const { first, last } = drag.selected;
  return (
    <SelectionHighlight
      span={drag.selected}
      count={periods.length}
      frame={frame}
      label={selection.describe(first, last)}
    />
  );
}

function plotClassOf(smoothed: boolean, selectable: boolean): string {
  return ['plot-svg', ...(smoothed ? ['smoothed-on'] : []), ...(selectable ? ['selectable'] : [])].join(' ');
}

function Drawing({ size, layers, onHover, ...props }: DrawingProps) {
  const glowId = `glow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const frame = frameOf(size, props, layers);
  const scale = plotScaleOf(props, layers);
  const series = { periods: props.periods, frame, max: scale.max, glowId, format: props.format };
  const trend = props.trend
    ? { trend: props.trend, count: props.periods.length, frame, max: scale.max, format: props.format, layers }
    : null;
  return (
    <svg
      className={plotClassOf(trend !== null && layers.smoothed, props.selection !== undefined)}
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${size.width} ${size.height}`}
      role="img"
      aria-label={props.label}
    >
      <Glow id={glowId} />
      <PartialShades periods={props.periods} frame={frame} />
      <Grid frame={frame} scale={scale} unit={props.unit} dayHours={props.dayHours} />
      <PeriodLabels frame={frame} periods={props.periods} />
      {trend ? <TrendBehind {...trend} /> : null}
      {props.kind === 'line' ? <Behind periods={props.periods} frame={frame} max={scale.max} layers={layers} /> : null}
      {props.kind === 'line' ? <LineSeries {...series} /> : <BarSeries {...series} />}
      {trend ? <TrendInFront {...trend} /> : null}
      <Bands {...props} frame={frame} onHover={onHover} />
      <DragHighlight {...props} frame={frame} />
    </svg>
  );
}

function legendOf(kind: ChartProps['kind']): string {
  return kind === 'line'
    ? 'Dots: each period, hollow when in progress or a low sample.'
    : 'Bars: each period, outlined when in progress.';
}

function shadedReasonsOf(periods: ChartPeriod[], fallback: string): string | null {
  const shaded = periods.filter((period) => period.partial);
  const reasons = new Set(shaded.map((period) => period.partialLabel ?? fallback));
  return reasons.size > 0 ? [...reasons].join(' or ') : null;
}

function Captions({
  kind,
  layers,
  periods,
  trend,
  partialLabel,
}: {
  kind: ChartProps['kind'];
  layers: Layers;
  periods: ChartPeriod[];
  trend: boolean;
  partialLabel: string;
}) {
  return (
    <div className="chart-caption">
      {[
        legendOf(kind),
        ...(trend ? trendCaptionsOf(layers) : []),
        ...captionsOf(layers, shadedReasonsOf(periods, partialLabel)),
      ].map((caption) => (
        <span key={caption}>{caption}</span>
      ))}
    </div>
  );
}

function HoverTooltip({ size, layers, hovered, ...props }: ChartProps & HoverProps) {
  const active = hovered === null ? undefined : props.periods[hovered];
  if (!active || hovered === null) return null;
  return (
    <Tooltip
      period={active}
      format={props.format}
      showP90={props.kind === 'line'}
      unit={props.unit}
      partialLabel={props.partialLabel}
      leftPercent={(xOf(frameOf(size, props, layers), props.periods.length, hovered) / size.width) * 100}
    />
  );
}

export function Chart(props: ChartProps) {
  const [ref, size] = useSize();
  const [layers, setLayers] = useState<Layers>(() => ({ ...DEFAULT_LAYERS, ...props.initialLayers }));
  const [replays, setReplays] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const drag = useDragSelection(props.selection);
  return (
    <div className="chart">
      <Toolbar
        kind={props.kind}
        commentTotals={props.commentTotals === true}
        trend={props.trend !== undefined}
        layers={layers}
        onChange={setLayers}
        onReplay={() => setReplays(replays + 1)}
      />
      <div className="plot" ref={ref}>
        <Drawing key={replays} {...props} size={size} layers={layers} onHover={setHovered} drag={drag} />
        <HoverTooltip {...props} size={size} layers={layers} hovered={drag.selected ? null : hovered} />
      </div>
      <Captions
        kind={props.kind}
        layers={layers}
        periods={props.periods}
        trend={props.trend !== undefined}
        partialLabel={props.partialLabel}
      />
    </div>
  );
}
