import type { ReviewTimeMap, ReviewTimeMapPoint } from '#src/domain/index.ts';
import { useState } from 'react';
import {
  axesOf,
  CORNERS,
  durationOf,
  dotKeyOf,
  FRAME,
  FRAME_HEIGHT,
  mapViewOf,
  shareOfTotal,
  shareOnAxis,
  tickLabelOf,
  xOfShare,
  yOfShare,
  type MapAxes,
  type MapDot,
  type MapView,
} from '#src/web/review-time-map.ts';
import type { WorkingDay } from '@fluxion/insight/web';

const TICK_GAP = 10;
const TICK_BASELINE = 4;
const CORNER_INSET = 10;
const CORNER_DROP = 16;
const PERCENT = 100;
const AXIS_LABEL_DROP = 22;

function GridLines({ axes, day }: { axes: MapAxes; day: WorkingDay }) {
  return (
    <>
      {axes.completion.ticks.map((tick) => {
        const y = yOfShare(shareOnAxis(axes.completion, tick));
        return (
          <g key={`y${tick}`}>
            <line x1={FRAME.left} x2={FRAME.width - FRAME.right} y1={y} y2={y} stroke="var(--line)" />
            <text className="axis y" x={FRAME.left - TICK_GAP} y={y + TICK_BASELINE} textAnchor="end">
              {tickLabelOf(tick, day)}
            </text>
          </g>
        );
      })}
      {axes.waiting.ticks.map((tick) => {
        const x = xOfShare(shareOnAxis(axes.waiting, tick));
        return (
          <g key={`x${tick}`}>
            <line x1={x} x2={x} y1={FRAME.top} y2={FRAME.laneBottom} stroke="var(--line)" />
            <text className="axis x" x={x} y={FRAME.laneBottom + AXIS_LABEL_DROP} textAnchor="middle">
              {tickLabelOf(tick, day)}
            </text>
          </g>
        );
      })}
    </>
  );
}

function AxisTitles() {
  const middle = (FRAME.left + FRAME.width - FRAME.right) / 2;
  return (
    <>
      <text className="axis-title waiting" x={middle} y={FRAME_HEIGHT - CORNER_INSET} textAnchor="middle">
        Review waiting time →
      </text>
      <text
        className="axis-title completion"
        transform={`translate(${CORNER_INSET + CORNER_DROP / 2} ${(FRAME.top + FRAME.plotBottom) / 2}) rotate(-90)`}
        textAnchor="middle"
      >
        Review completion time →
      </text>
    </>
  );
}

function Corners() {
  const right = FRAME.width - FRAME.right - CORNER_INSET;
  const left = FRAME.left + CORNER_INSET;
  return (
    <>
      <text className="corner" x={left} y={FRAME.top + CORNER_DROP}>
        {CORNERS.topLeft}
      </text>
      <text className="corner" x={right} y={FRAME.top + CORNER_DROP} textAnchor="end">
        {CORNERS.topRight}
      </text>
      <text className="corner" x={left} y={FRAME.plotBottom - CORNER_INSET}>
        {CORNERS.bottomLeft}
      </text>
      <text className="corner" x={right} y={FRAME.plotBottom - CORNER_INSET} textAnchor="end">
        {CORNERS.bottomRight}
      </text>
    </>
  );
}

function Lane() {
  return (
    <>
      <rect
        className="lane"
        x={FRAME.left}
        y={FRAME.laneTop}
        width={FRAME.width - FRAME.left - FRAME.right}
        height={FRAME.laneBottom - FRAME.laneTop}
      />
      <text className="corner" x={FRAME.left + CORNER_INSET} y={FRAME.laneTop + CORNER_DROP}>
        Merged without response
      </text>
    </>
  );
}

function MedianLines({ view }: { view: MapView }) {
  const { waitingX, completionY } = view.lines;
  return (
    <>
      {waitingX === null ? null : (
        <line className="median-line waiting" x1={waitingX} x2={waitingX} y1={FRAME.top} y2={FRAME.laneBottom} />
      )}
      {completionY === null ? null : (
        <line
          className="median-line completion"
          x1={FRAME.left}
          x2={FRAME.width - FRAME.right}
          y1={completionY}
          y2={completionY}
        />
      )}
    </>
  );
}

interface DotsProps {
  dots: MapDot[];
  chosen: string | null;
  onChoose(key: string): void;
  onHover(dot: MapDot | null): void;
}

function Dots({ dots, chosen, onChoose, onHover }: DotsProps) {
  return dots.map((dot) => (
    <circle
      key={dot.key}
      className={dotClassOf(dot, chosen)}
      cx={dot.x}
      cy={dot.y}
      r={dot.radius}
      role="button"
      tabIndex={0}
      aria-label={dot.label}
      aria-pressed={dot.key === chosen}
      onClick={() => onChoose(dot.key)}
      onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onChoose(dot.key)}
      onMouseEnter={() => onHover(dot)}
      onMouseLeave={() => onHover(null)}
    />
  ));
}

function dotClassOf(dot: MapDot, chosen: string | null): string {
  const unanswered = dot.point.completionHours === undefined ? ' unanswered' : '';
  return `map-dot${unanswered}${dot.key === chosen ? ' chosen' : ''}`;
}

function Hovered({ dot }: { dot: MapDot | null }) {
  if (!dot) return null;
  return (
    <div
      role="tooltip"
      className="chart-tooltip"
      style={{
        left: `${(dot.x / FRAME.width) * PERCENT}%`,
        top: `${((dot.y - dot.radius) / FRAME_HEIGHT) * PERCENT}%`,
        transform: 'translate(-50%, -110%)',
      }}
    >
      {dot.label}
    </div>
  );
}

interface PlotProps {
  axes: MapAxes;
  view: MapView;
  day: WorkingDay;
  chosen: string | null;
  onChoose(key: string): void;
}

function Plot({ axes, view, day, chosen, onChoose }: PlotProps) {
  const [hovered, setHovered] = useState<MapDot | null>(null);
  return (
    <div className="map-plot">
      <svg viewBox={`0 0 ${FRAME.width} ${FRAME_HEIGHT}`} role="group" aria-label="Pull requests by review time">
        <GridLines axes={axes} day={day} />
        <Lane />
        <Corners />
        <AxisTitles />
        <MedianLines view={view} />
        <Dots dots={view.dots} chosen={chosen} onChoose={onChoose} onHover={setHovered} />
      </svg>
      <Hovered dot={hovered} />
    </div>
  );
}

function Legend({ view, day }: { view: MapView; day: WorkingDay }) {
  return (
    <p className="map-legend muted">
      <span className="swatch waiting" /> median waiting <b>{durationOf(view.medians.waiting, day)}</b>
      <span className="swatch completion" /> median completion <b>{durationOf(view.medians.completion, day)}</b>
      <span>Dot size: comments. Dashed lines: medians of the PRs shown.</span>
    </p>
  );
}

function TimelineBar({ point, day }: { point: ReviewTimeMapPoint; day: WorkingDay }) {
  const waitingShare =
    point.completionHours === undefined ? PERCENT : shareOfTotal(point.waitingHours, point.totalHours);
  return (
    <div className="timeline-bar">
      <span className="timeline-part waiting" style={{ width: `${waitingShare}%` }} />
      {point.completionHours === undefined ? null : (
        <span className="timeline-part completion" style={{ width: `${PERCENT - waitingShare}%` }} />
      )}
      {point.commentOffsets.map((offset, index) => (
        <span
          key={index}
          className="timeline-tick"
          style={{ left: `${shareOfTotal(offset, point.totalHours)}%` }}
          aria-label={`Comment at ${durationOf(offset, day)}`}
        />
      ))}
    </div>
  );
}

function TimelineCaption({ point, day }: { point: ReviewTimeMapPoint; day: WorkingDay }) {
  const completion =
    point.completionHours === undefined
      ? 'merged without a human response'
      : `completion ${durationOf(point.completionHours, day)}`;
  return (
    <p className="muted timeline-caption">
      Waiting {durationOf(point.waitingHours, day)} · {completion} · total {durationOf(point.totalHours, day)} ·{' '}
      {point.comments} {point.comments === 1 ? 'comment' : 'comments'}
    </p>
  );
}

export function Timeline({ point, day }: { point: ReviewTimeMapPoint; day: WorkingDay }) {
  const title = `${point.repository} #${point.number}`;
  return (
    <section className="timeline" aria-label={`Timeline of ${title}`}>
      <header>
        <h3>{title}</h3>
        <a href={point.url} target="_blank" rel="noreferrer">
          Open {title} on its host
        </a>
      </header>
      <TimelineBar point={point} day={day} />
      <TimelineCaption point={point} day={day} />
    </section>
  );
}

interface FigureProps {
  map: ReviewTimeMap;
  period: string | null;
  day: WorkingDay;
}

export function ReviewTimeMapFigure({ map, period, day }: FigureProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const view = mapViewOf(map, period, day);
  const point = view.shown.find((one) => dotKeyOf(one) === chosen);
  return (
    <figure className="review-time-map" aria-label="Review time map">
      <figcaption className="distribution-head">
        <div>
          <h2>Review time map</h2>
          <p className="muted">
            Showing {view.scope} · {view.shown.length} merged {view.shown.length === 1 ? 'PR' : 'PRs'}. Click a period
            on the chart to narrow the map, and again to return.
          </p>
        </div>
      </figcaption>
      {view.shown.length === 0 ? (
        <p className="empty">No merged PRs in {view.scope}</p>
      ) : (
        <>
          <Plot axes={axesOf(map, day)} view={view} day={day} chosen={chosen} onChoose={setChosen} />
          <Legend view={view} day={day} />
        </>
      )}
      {point ? <Timeline point={point} day={day} /> : null}
    </figure>
  );
}
