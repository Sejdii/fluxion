import type { WeeklyHeatmap as Heatmap } from '@fluxion/core';
import { Fragment, useState, type MouseEvent } from 'react';
import { heatmapModelOf, MOMENTS, type HeatmapModel, type Moment } from './weekly-heatmap.js';

const PERCENT = 100;
const DAY_BAR_EM = 4;

interface Hovered {
  label: string;
  left: number;
  top: number;
}

function Switch({ moment, onMoment }: { moment: Moment; onMoment(moment: Moment): void }) {
  return (
    <div role="group" aria-label="Moment" className="seg">
      {MOMENTS.map((option) => (
        <button key={option.moment} aria-pressed={option.moment === moment} onClick={() => onMoment(option.moment)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function HourTotals({ model }: { model: HeatmapModel }) {
  return (
    <>
      <div />
      {model.columns.map((column) => (
        <div key={column.hour} className="heatmap-hour-bar">
          <div className="heatmap-bar" style={{ height: `${barShare(column.total, model.highestColumn)}%` }} />
          <span className="heatmap-hour-total">{column.total}</span>
        </div>
      ))}
      <div />
    </>
  );
}

function barShare(value: number, highest: number): number {
  return highest === 0 ? 0 : (value / highest) * PERCENT;
}

function Rows({ model, onHover }: { model: HeatmapModel; onHover(hovered: Hovered | null): void }) {
  const hover = (label: string) => (event: MouseEvent<HTMLDivElement>) => {
    const cell = event.currentTarget;
    onHover({ label, left: cell.offsetLeft + cell.offsetWidth / 2, top: cell.offsetTop });
  };
  return model.rows.map((row) => (
    <Fragment key={row.weekday}>
      <span className="heatmap-day">{row.short}</span>
      {row.cells.map((cell) => (
        <div
          key={cell.hour}
          className={cell.fill ? 'heatmap-cell' : 'heatmap-cell blank'}
          style={cell.fill ? { background: cell.fill } : undefined}
          role="img"
          aria-label={cell.label}
          onMouseEnter={hover(cell.label)}
          onMouseLeave={() => onHover(null)}
        />
      ))}
      <div className="heatmap-day-sum num">
        <span
          className="heatmap-bar"
          style={{ width: `${(barShare(row.total, model.highestRow) * DAY_BAR_EM) / PERCENT}em` }}
        />
        <span className="heatmap-day-total">{row.total}</span>
      </div>
    </Fragment>
  ));
}

function HourLabels({ model }: { model: HeatmapModel }) {
  return (
    <>
      <div />
      {model.columns.map((column) => (
        <span key={column.hour} className={column.partial ? 'heatmap-hour partial' : 'heatmap-hour'}>
          {column.label}
        </span>
      ))}
      <div />
    </>
  );
}

function Grid({ model }: { model: HeatmapModel }) {
  const [hovered, setHovered] = useState<Hovered | null>(null);
  return (
    <div
      className="heatmap-grid"
      style={{ gridTemplateColumns: `3em repeat(${model.columns.length}, minmax(0, 1fr)) 6em` }}
    >
      <HourTotals model={model} />
      <Rows model={model} onHover={setHovered} />
      <HourLabels model={model} />
      {hovered ? (
        <div
          role="tooltip"
          className="chart-tooltip"
          style={{ left: hovered.left, top: hovered.top, transform: 'translate(-50%, -110%)' }}
        >
          {hovered.label}
        </div>
      ) : null}
    </div>
  );
}

function Peaks({ model }: { model: HeatmapModel }) {
  return (
    <aside className="heatmap-peaks">
      {model.peaks.length === 0 ? (
        <p className="heatmap-peak-empty">No merged PRs in working hours.</p>
      ) : (
        model.peaks.map((peak) => (
          <p key={peak.caption} className="heatmap-peak-line">
            <b>{peak.title}</b>
            <span>{peak.caption}</span>
          </p>
        ))
      )}
    </aside>
  );
}

interface FigureProps {
  heatmap: Heatmap;
  moment: Moment;
  onMoment(moment: Moment): void;
}

export function WeeklyHeatmapFigure({ heatmap, moment, onMoment }: FigureProps) {
  const model = heatmapModelOf(heatmap[moment]);
  const subtitle = MOMENTS.find((option) => option.moment === moment)?.subtitle;
  return (
    <figure className="heatmap" aria-label="Weekly heatmap">
      <figcaption className="distribution-head">
        <div>
          <h2>Weekly heatmap</h2>
          <p className="muted heatmap-subtitle">
            Merged PRs only, {subtitle} · totals over the range · {model.timeZone}
          </p>
        </div>
        <Switch moment={moment} onMoment={onMoment} />
      </figcaption>
      <div className="heatmap-layout">
        <Grid model={model} />
        <Peaks model={model} />
      </div>
      {model.highestCell > 0 ? (
        <div className="heatmap-legend muted">
          1 <span className="heatmap-ramp" /> {model.highestCell} PRs · empty cell = 0
        </div>
      ) : null}
      <p className="heatmap-outside muted">
        {model.outsideLine}
        {model.hasPartialHours ? ' Dotted hours are only partly working time.' : ''}
      </p>
    </figure>
  );
}

export function WeeklyHeatmap({ heatmap }: { heatmap: Heatmap }) {
  const [moment, setMoment] = useState<Moment>('merged');
  return <WeeklyHeatmapFigure heatmap={heatmap} moment={moment} onMoment={setMoment} />;
}
