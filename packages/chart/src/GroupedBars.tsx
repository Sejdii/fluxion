import { useState } from 'react';
import { Grid } from '#src/Axes.tsx';
import { bandOf, PLOT_MARGIN, xOf, yOf, type Frame } from '#src/geometry.ts';
import { scaleOf, type Scale } from '#src/scale.ts';
import type { ChartGroup, ChartGroupBar, GroupedBarsProps } from '#src/types.ts';
import { useSize, type Size } from '#src/useSize.ts';

const GROUP_FILL = 0.6;
const BAR_GAP = 2;
const BAR_RADIUS = 4;
const MIN_BAR_HEIGHT = 2;
const BOTTOM = 56;
const VALUE_LIFT = 8;
const LABEL_OFFSET = 22;
const COUNT_OFFSET = 42;
const PERCENT = 100;

interface Hovered {
  group: number;
  bar: ChartGroupBar;
}

function frameOf(size: Size): Frame {
  return { ...size, ...PLOT_MARGIN, bottom: BOTTOM };
}

interface BarBox {
  x: number;
  width: number;
  top: number;
  baseline: number;
}

interface BarProps {
  bar: ChartGroupBar;
  box: BarBox;
  faded: boolean;
  plotTop: number;
  onHover(bar: ChartGroupBar | null): void;
}

function Bar({ bar, box, faded, plotTop, onHover }: BarProps) {
  const { x, width, top, baseline } = box;
  return (
    <g
      role="img"
      aria-label={`${bar.title} · ${bar.detail}`}
      onMouseEnter={() => onHover(bar)}
      onMouseLeave={() => onHover(null)}
    >
      <rect
        className={`grouped-bar ${bar.series}${faded ? ' faded' : ''}`}
        x={x}
        y={top}
        width={width}
        height={baseline - top}
        rx={BAR_RADIUS}
      />
      <text className="value-label" x={x + width / 2} y={top - VALUE_LIFT} textAnchor="middle">
        {bar.text}
      </text>
      <rect x={x} y={plotTop} width={width} height={baseline - plotTop} fill="transparent" />
    </g>
  );
}

interface GroupProps {
  group: ChartGroup;
  index: number;
  count: number;
  frame: Frame;
  scale: Scale;
  onHover(hovered: Hovered | null): void;
}

function GroupBars({ group, index, count, frame, scale, onHover }: GroupProps) {
  const width = (bandOf(frame, count) * GROUP_FILL) / group.bars.length;
  const left = xOf(frame, count, index) - (width * group.bars.length) / 2;
  const baseline = frame.height - frame.bottom;
  return group.bars.map((bar, position) => {
    if (bar.value === null) return null;
    const top = baseline - Math.max(MIN_BAR_HEIGHT, baseline - yOf(frame, scale.max, bar.value));
    return (
      <Bar
        key={bar.series}
        bar={bar}
        box={{ x: left + width * position + BAR_GAP / 2, width: width - BAR_GAP, top, baseline }}
        faded={group.faded}
        plotTop={frame.top}
        onHover={(hovered) => onHover(hovered && { group: index, bar: hovered })}
      />
    );
  });
}

function GroupLabels({ groups, frame }: { groups: ChartGroup[]; frame: Frame }) {
  const baseline = frame.height - frame.bottom;
  return groups.map((group, index) => {
    const x = xOf(frame, groups.length, index);
    return (
      <g key={group.label}>
        <text className="axis x" x={x} y={baseline + LABEL_OFFSET} textAnchor="middle">
          {group.label}
        </text>
        <text className="bin-count" x={x} y={baseline + COUNT_OFFSET} textAnchor="middle">
          {group.note}
        </text>
      </g>
    );
  });
}

function GroupTooltip({ bar, leftPercent }: { bar: ChartGroupBar; leftPercent: number }) {
  return (
    <div role="tooltip" className="chart-tooltip" style={{ left: `${leftPercent}%` }}>
      <div className="label">{bar.title}</div>
      <div>{bar.detail}</div>
    </div>
  );
}

function leftPercentOf(frame: Frame, count: number, group: number): number {
  return (xOf(frame, count, group) / frame.width) * PERCENT;
}

export function GroupedBars({ groups, unit, dayHours }: GroupedBarsProps) {
  const [ref, size] = useSize();
  const [hovered, setHovered] = useState<Hovered | null>(null);
  const frame = frameOf(size);
  const values = groups.flatMap((group) => group.bars.map((bar) => bar.value ?? 0));
  const scale = scaleOf(Math.max(0, ...values), unit, dayHours);
  return (
    <div className="plot" ref={ref}>
      <svg className="plot-svg" width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`}>
        <Grid frame={frame} scale={scale} unit={unit} dayHours={dayHours} />
        {groups.map((group, index) => (
          <GroupBars
            key={group.label}
            group={group}
            index={index}
            count={groups.length}
            frame={frame}
            scale={scale}
            onHover={setHovered}
          />
        ))}
        <GroupLabels groups={groups} frame={frame} />
      </svg>
      {hovered ? (
        <GroupTooltip bar={hovered.bar} leftPercent={leftPercentOf(frame, groups.length, hovered.group)} />
      ) : null}
    </div>
  );
}
