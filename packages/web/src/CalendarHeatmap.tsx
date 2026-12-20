import type { CalendarHeatmap } from '@fluxion/core';
import type { CSSProperties } from 'react';
import { calendarModelOf, type CalendarCell, type CalendarModel, type CalendarWeek } from './calendar-heatmap.js';

function placement(column: number, row: number): CSSProperties {
  return { gridColumn: column + 2, gridRow: row + 2 };
}

function Cell({ cell, column }: { cell: CalendarCell; column: number }) {
  if (cell.count === null) return <div className="calendar-cell empty" style={placement(column, cell.row)} />;
  return (
    <div
      className="calendar-cell"
      data-level={cell.level}
      style={{ ...placement(column, cell.row), ...(cell.fill ? { background: cell.fill } : {}) }}
      role="img"
      aria-label={cell.label}
      title={cell.label}
    />
  );
}

function Week({ week, column }: { week: CalendarWeek; column: number }) {
  return (
    <>
      {week.month ? (
        <span className="calendar-month" style={{ gridColumn: column + 2, gridRow: 1 }}>
          {week.month}
        </span>
      ) : null}
      {week.cells.map((cell) => (
        <Cell key={cell.date} cell={cell} column={column} />
      ))}
    </>
  );
}

function Grid({ model }: { model: CalendarModel }) {
  const size = { '--weeks': model.weeks.length, '--days': model.days.length } as CSSProperties;
  return (
    <div className="calendar-scroll">
      <div className="calendar-grid" style={size}>
        {model.days.map((day, row) => (
          <span key={day} className="calendar-day" style={{ gridColumn: 1, gridRow: row + 2 }}>
            {day}
          </span>
        ))}
        {model.weeks.map((week, column) => (
          <Week key={week.cells[0]?.date} week={week} column={column} />
        ))}
      </div>
    </div>
  );
}

function Legend({ model }: { model: CalendarModel }) {
  return (
    <div className="calendar-legend muted">
      {model.shades.map((shade) => (
        <span key={shade.level} className="calendar-legend-item">
          <span
            className="calendar-swatch"
            style={shade.fill ? { background: shade.fill } : undefined}
            data-level={shade.level}
          />
          <span className="calendar-legend-label">{shade.label}</span>
        </span>
      ))}
      <span>PRs per date</span>
    </div>
  );
}

export function CalendarHeatmapFigure({ heatmap }: { heatmap: CalendarHeatmap }) {
  const model = calendarModelOf(heatmap);
  return (
    <figure className="heatmap" aria-label="Calendar heatmap">
      <figcaption className="distribution-head">
        <div>
          <h2>Calendar heatmap</h2>
          <p className="muted heatmap-subtitle">Merged PRs only, by the date they were merged · {model.timeZone}</p>
        </div>
      </figcaption>
      <Grid model={model} />
      <Legend model={model} />
      <p className="calendar-outside muted">{model.outsideLine}</p>
    </figure>
  );
}
