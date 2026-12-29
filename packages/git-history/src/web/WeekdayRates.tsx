import type { WeekdayRates } from '#src/domain/index.ts';
import { GroupedBarsFigure } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';
import { leftOutLine, weekdayGroupsOf } from '#src/web/weekday-rates.ts';

interface FigureProps {
  title: string;
  rates: WeekdayRates;
  unit: string;
  countUnit: string;
  day: WorkingDay;
}

const DESCRIPTION =
  'Daily rate of each weekday over the whole range: its total divided by the number of those days, days without commits included.';

export function WeekdayRatesFigure({ title, rates, unit, countUnit, day }: FigureProps) {
  const leftOut = leftOutLine(rates, countUnit);
  return (
    <GroupedBarsFigure
      variant="weekday-rates"
      title={`${title} by weekday`}
      notes={leftOut ? [DESCRIPTION, leftOut] : [DESCRIPTION]}
      groups={weekdayGroupsOf(rates, unit, day)}
      unit={unit}
      dayHours={day.hours}
    />
  );
}
