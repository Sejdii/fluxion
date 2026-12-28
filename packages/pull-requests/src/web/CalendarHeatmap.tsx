import type { CalendarHeatmap } from '#src/domain/index.ts';
import { useState, type CSSProperties, type MouseEvent } from 'react';
import {
  calendarModelOf,
  isDrawn,
  type CalendarCell,
  type CalendarModel,
  type CalendarWeek,
} from '#src/web/calendar-heatmap.ts';

function placement(column: number, row: number): CSSProperties {
  return { gridColumn: column + 2, gridRow: row + 2 };
}

interface Hovered {
  label: string;
  left: number;
  top: number;
}

type OnHover = (hovered: Hovered | null) => void;

function Cell({ cell, column, onHover }: { cell: CalendarCell; column: number; onHover: OnHover }) {
  if (!isDrawn(cell)) return <div className="calendar-cell empty" style={placement(column, cell.row)} />;
  const shading =
    cell.kind === 'day'
      ? { className: 'calendar-cell', level: cell.level, fill: cell.fill }
      : { className: 'calendar-cell holiday', level: undefined, fill: null };
  return (
    <div
      className={shading.className}
      data-level={shading.level}
      style={{ ...placement(column, cell.row), ...(shading.fill ? { background: shading.fill } : {}) }}
      role="img"
      aria-label={cell.label}
      onMouseEnter={(event: MouseEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        onHover({ label: cell.label, left: box.left + box.width / 2, top: box.top });
      }}
      onMouseLeave={() => onHover(null)}
    />
  );
}

function Week({ week, column, onHover }: { week: CalendarWeek; column: number; onHover: OnHover }) {
  return (
    <>
      {week.month ? (
        <span className="calendar-month" style={{ gridColumn: column + 2, gridRow: 1 }}>
          {week.month}
        </span>
      ) : null}
      {week.cells.map((cell) => (
        <Cell key={cell.date} cell={cell} column={column} onHover={onHover} />
      ))}
    </>
  );
}

function Tooltip({ hovered }: { hovered: Hovered }) {
  return (
    <div
      role="tooltip"
      className="chart-tooltip"
      style={{
        position: 'fixed',
        left: hovered.left,
        top: hovered.top,
        transform: 'translate(-50%, -120%)',
        pointerEvents: 'none',
      }}
    >
      {hovered.label}
    </div>
  );
}

function Grid({ model }: { model: CalendarModel }) {
  const [hovered, setHovered] = useState<Hovered | null>(null);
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
          <Week key={week.cells[0]?.date} week={week} column={column} onHover={setHovered} />
        ))}
      </div>
      {hovered ? <Tooltip hovered={hovered} /> : null}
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
      {model.hasHolidays ? (
        <span className="calendar-legend-item">
          <span className="calendar-swatch holiday" />
          <span className="calendar-legend-label">Holiday</span>
        </span>
      ) : null}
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
