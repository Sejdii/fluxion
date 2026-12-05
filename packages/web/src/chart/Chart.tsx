import { useId, useState } from 'react';
import { Grid, PeriodLabels } from './Axes.js';
import { bandOf, maxOf, xOf, type Frame } from './geometry.js';
import { Behind, captionsOf } from './Layers.js';
import { PartialShades } from './Markers.js';
import { scaleOf } from './scale.js';
import { BarSeries, LineSeries } from './Series.js';
import { Toolbar } from './Toolbar.js';
import { Tooltip } from './Tooltip.js';
import { TrendBehind, TrendInFront, trendCaptionsOf, trendPeakOf, trendTopOf } from './Trend.js';
import type { ChartPeriod, ChartProps, Layers } from './types.js';
import { useSize, type Size } from './useSize.js';

const DEFAULT_LAYERS: Layers = { ends: true, arrow: false, smoothed: false, steps: false, p90: false, counts: false, commentTotals: false };
const MARGIN = { left: 56, right: 16, top: 34, bottom: 34 };

function Hover({ periods, frame, onHover }: { periods: ChartPeriod[]; frame: Frame; onHover(index: number | null): void }) {
  const band = bandOf(frame, periods.length);
  return periods.map((period, index) => (
    <rect key={period.period} className="hover" x={xOf(frame, periods.length, index) - band / 2} y={frame.top} width={band} height={frame.height - frame.top - frame.bottom} fill="transparent" onMouseEnter={() => onHover(index)} onMouseLeave={() => onHover(null)} />
  ));
}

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
}

function frameOf(size: Size, props: ChartProps, layers: Layers): Frame {
  return { ...size, ...MARGIN, top: MARGIN.top + trendTopOf(props.trend, layers) };
}

function Drawing({ size, layers, onHover, ...props }: DrawingProps) {
  const glowId = `glow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const frame = frameOf(size, props, layers);
  const scale = scaleOf(Math.max(maxOf(props.periods, layers.p90), trendPeakOf(props.trend)), props.unit);
  const series = { periods: props.periods, frame, max: scale.max, glowId, format: props.format };
  const trend = props.trend ? { trend: props.trend, count: props.periods.length, frame, max: scale.max, format: props.format, layers } : null;
  return (
    <svg className={trend && layers.smoothed ? 'plot-svg smoothed-on' : 'plot-svg'} width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} role="img" aria-label={props.label}>
      <Glow id={glowId} />
      <PartialShades periods={props.periods} frame={frame} />
      <Grid frame={frame} scale={scale} unit={props.unit} />
      <PeriodLabels frame={frame} periods={props.periods} />
      {trend ? <TrendBehind {...trend} /> : null}
      {props.kind === 'line' ? <Behind periods={props.periods} frame={frame} max={scale.max} layers={layers} /> : null}
      {props.kind === 'line' ? <LineSeries {...series} /> : <BarSeries {...series} />}
      {trend ? <TrendInFront {...trend} /> : null}
      <Hover periods={props.periods} frame={frame} onHover={onHover} />
    </svg>
  );
}

function Captions({ kind, layers, periods, trend }: { kind: ChartProps['kind']; layers: Layers; periods: ChartPeriod[]; trend: boolean }) {
  const legend = kind === 'line' ? 'Dots: each period, hollow when in progress or a low sample.' : 'Bars: each period, outlined when in progress.';
  return (
    <div className="chart-caption">
      {[legend, ...(trend ? trendCaptionsOf(layers) : []), ...captionsOf(layers, periods.some((period) => period.partial))].map((caption) => (
        <span key={caption}>{caption}</span>
      ))}
    </div>
  );
}

export function Chart(props: ChartProps) {
  const [ref, size] = useSize();
  const [layers, setLayers] = useState<Layers>(() => ({ ...DEFAULT_LAYERS, ...props.initialLayers }));
  const [replays, setReplays] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered === null ? undefined : props.periods[hovered];
  return (
    <div className="chart">
      <Toolbar kind={props.kind} commentTotals={props.commentTotals === true} trend={props.trend !== undefined} layers={layers} onChange={setLayers} onReplay={() => setReplays(replays + 1)} />
      <div className="plot" ref={ref}>
        <Drawing key={replays} {...props} size={size} layers={layers} onHover={setHovered} />
        {active && hovered !== null ? <Tooltip period={active} format={props.format} showP90={props.kind === 'line'} leftPercent={(xOf(frameOf(size, props, layers), props.periods.length, hovered) / size.width) * 100} /> : null}
      </div>
      <Captions kind={props.kind} layers={layers} periods={props.periods} trend={props.trend !== undefined} />
    </div>
  );
}
