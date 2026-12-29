import type { WeekdayRates } from '#src/domain/index.ts';
import { GroupedBars } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';
import { leftOutLine, weekdayGroupsOf } from '#src/web/weekday-rates.ts';

interface FigureProps {
  title: string;
  rates: WeekdayRates;
  unit: string;
  day: WorkingDay;
}

export function WeekdayRatesFigure({ title, rates, unit, day }: FigureProps) {
  const heading = `${title} by weekday`;
  const leftOut = leftOutLine(rates);
  return (
    <figure className="distribution weekday-rates" aria-label={heading}>
      <figcaption className="distribution-head">
        <div>
          <h2>{heading}</h2>
          <p className="muted">
            Daily rate of each weekday over the whole range: its commits divided by the number of those days, days
            without commits included.
          </p>
          {leftOut ? <p className="muted">{leftOut}</p> : null}
        </div>
      </figcaption>
      <GroupedBars groups={weekdayGroupsOf(rates, unit, day)} unit={unit} dayHours={day.hours} />
    </figure>
  );
}
