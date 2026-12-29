import type { WeekdayBreakdown } from '#src/domain/index.ts';
import type { GroupMetric } from '@fluxion/insight';
import { GroupedBarsFigure } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';
import { PARTIAL_LABEL } from '#src/web/format.ts';
import { leftOutLine, WEEKDAY_STATISTICS, weekdayGroupsOf } from '#src/web/weekday-breakdown.ts';

interface FigureProps {
  breakdown: WeekdayBreakdown;
  metric: GroupMetric;
  day: WorkingDay;
}

const DESCRIPTION =
  'Merged PRs of the whole range by the weekday they became ready for review. A weekday with low n is faded, and has no p90.';

function Legend() {
  return (
    <p className="map-legend muted">
      {WEEKDAY_STATISTICS.map((statistic) => (
        <span key={statistic}>
          <span className={`swatch ${statistic}`} /> {statistic}
        </span>
      ))}
    </p>
  );
}

export function WeekdayBreakdownFigure({ breakdown, metric, day }: FigureProps) {
  const leftOut = leftOutLine(breakdown);
  return (
    <GroupedBarsFigure
      variant="weekday-breakdown"
      title={`${metric.presentation.name} by weekday`}
      notes={leftOut ? [DESCRIPTION, leftOut] : [DESCRIPTION]}
      aside={breakdown.partial ? <span className="distribution-note">{PARTIAL_LABEL}</span> : null}
      groups={weekdayGroupsOf(breakdown, metric.unit, day)}
      unit={metric.unit}
      dayHours={day.hours}
      legend={<Legend />}
    />
  );
}
