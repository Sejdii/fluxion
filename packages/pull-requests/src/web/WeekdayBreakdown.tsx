import type { WeekdayBreakdown } from '#src/domain/index.ts';
import type { GroupMetric } from '@fluxion/insight';
import { GroupedBars } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';
import { PARTIAL_LABEL } from '#src/web/format.ts';
import { leftOutLine, WEEKDAY_STATISTICS, weekdayGroupsOf } from '#src/web/weekday-breakdown.ts';

interface FigureProps {
  breakdown: WeekdayBreakdown;
  metric: GroupMetric;
  day: WorkingDay;
}

export function WeekdayBreakdownFigure({ breakdown, metric, day }: FigureProps) {
  const title = `${metric.presentation.name} by weekday`;
  const leftOut = leftOutLine(breakdown);
  return (
    <figure className="distribution weekday-breakdown" aria-label={title}>
      <figcaption className="distribution-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            Merged PRs of the whole range by the weekday they became ready for review. A weekday with low n is faded,
            and has no p90.
          </p>
          {leftOut ? <p className="muted">{leftOut}</p> : null}
        </div>
        {breakdown.partial ? <span className="distribution-note">{PARTIAL_LABEL}</span> : null}
      </figcaption>
      <GroupedBars groups={weekdayGroupsOf(breakdown, metric.unit, day)} unit={metric.unit} dayHours={day.hours} />
      <p className="map-legend muted">
        {WEEKDAY_STATISTICS.map((statistic) => (
          <span key={statistic}>
            <span className={`swatch ${statistic}`} /> {statistic}
          </span>
        ))}
      </p>
    </figure>
  );
}
