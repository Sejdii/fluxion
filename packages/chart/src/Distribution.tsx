import { Grid } from '#src/Axes.tsx';
import { Bars } from '#src/Bars.tsx';
import { useState } from 'react';
import { bandOf, PLOT_MARGIN, xOf, yOf, type Frame } from '#src/geometry.ts';
import { HoverBands } from '#src/HoverBands.tsx';
import { scaleOf } from '#src/scale.ts';
import type { ChartBin, ChartBinMarker, ChartPeriod, DistributionProps } from '#src/types.ts';
import { useSize, type Size } from '#src/useSize.ts';

const BIN_FILL = 0.8;
const X_LABEL_OFFSET = 22;
const COUNT_LIFT = 8;
const PERCENT = 100;
const MARKER_LABEL_LIFT = 8;
const MARKER_ROW_HEIGHT = 18;

function frameOf(size: Size): Frame {
  return { ...size, ...PLOT_MARGIN };
}

function barsOf(bins: ChartBin[]): ChartPeriod[] {
  return bins.map((bin) => ({
    period: bin.label,
    n: bin.count,
    median: bin.count,
    p90: null,
    lowSample: false,
    inProgress: false,
  }));
}

function BinLabels({ bins, frame, max }: { bins: ChartBin[]; frame: Frame; max: number }) {
  return bins.map((bin, index) => {
    const x = xOf(frame, bins.length, index);
    return (
      <g key={bin.label}>
        <text className="axis x" x={x} y={frame.height - frame.bottom + X_LABEL_OFFSET} textAnchor="middle">
          {bin.label}
        </text>
        <text className="bin-count value-label" x={x} y={yOf(frame, max, bin.count) - COUNT_LIFT} textAnchor="middle">
          {bin.count}
        </text>
      </g>
    );
  });
}

function Markers({ markers, count, frame }: { markers: ChartBinMarker[]; count: number; frame: Frame }) {
  const width = bandOf(frame, count) * BIN_FILL;
  return markers.map((marker, index) => {
    const top = frame.top - (markers.length - 1 - index) * MARKER_ROW_HEIGHT;
    const x = xOf(frame, count, marker.binIndex) - width / 2 + width * marker.offsetInBin;
    return (
      <g key={marker.label} role="img" aria-label={marker.label} className="bin-marker">
        <line x1={x} x2={x} y1={top} y2={frame.height - frame.bottom} />
        <text x={x} y={top - MARKER_LABEL_LIFT} textAnchor="middle">
          {marker.label}
        </text>
      </g>
    );
  });
}

function BinTooltip({ bin, leftPercent }: { bin: ChartBin; leftPercent: number }) {
  return (
    <div role="tooltip" className="chart-tooltip" style={{ left: `${leftPercent}%` }}>
      <div className="label">{bin.label}</div>
      <div>
        {bin.count} {bin.count === 1 ? 'PR' : 'PRs'} · {Math.round(bin.share * PERCENT)}% of the range
      </div>
    </div>
  );
}

function Drawing({
  size,
  bins,
  markers,
  onHover,
}: {
  size: Size;
  bins: ChartBin[];
  markers: ChartBinMarker[];
  onHover(index: number | null): void;
}) {
  const frame = frameOf(size);
  const scale = scaleOf(Math.max(0, ...bins.map((bin) => bin.count)));
  return (
    <svg className="plot-svg" width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`}>
      <Grid frame={frame} scale={scale} />
      <Bars
        periods={barsOf(bins)}
        frame={frame}
        max={scale.max}
        pick={(bar) => bar.n}
        className="count-bar grow"
        ratio={BIN_FILL}
      />
      <Markers markers={markers} count={bins.length} frame={frame} />
      <BinLabels bins={bins} frame={frame} max={scale.max} />
      <HoverBands keys={bins.map((bin) => bin.label)} frame={frame} onHover={onHover} />
    </svg>
  );
}

export function Distribution({ label, title, description, bins, markers, notes }: DistributionProps) {
  const [ref, size] = useSize();
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered === null ? undefined : bins[hovered];
  return (
    <figure className="distribution" aria-label={label}>
      <figcaption className="distribution-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
        </div>
        {notes.length > 0 ? (
          <div className="distribution-notes">
            {notes.map((note) => (
              <span key={note} className="distribution-note">
                {note}
              </span>
            ))}
          </div>
        ) : null}
      </figcaption>
      <div className="plot" ref={ref}>
        <Drawing size={size} bins={bins} markers={markers} onHover={setHovered} />
        {active && hovered !== null ? (
          <BinTooltip bin={active} leftPercent={(xOf(frameOf(size), bins.length, hovered) / size.width) * PERCENT} />
        ) : null}
      </div>
    </figure>
  );
}
