import type { Weekday, WorkSchedule } from '@fluxion/insight';
import { shownSettings, WEEKDAYS, type DashboardSettings } from '#src/dashboard-settings.ts';

export const DAY_LABELS: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export function describeSchedule(schedule: WorkSchedule): string {
  const days = WEEKDAYS.filter((day) => schedule.days.includes(day));
  const first = days[0];
  const last = days[days.length - 1];
  const contiguous =
    first !== undefined && last !== undefined && WEEKDAYS.indexOf(last) - WEEKDAYS.indexOf(first) + 1 === days.length;
  const label =
    contiguous && days.length > 2 && first && last
      ? `${DAY_LABELS[first]}–${DAY_LABELS[last]}`
      : days.map((day) => DAY_LABELS[day]).join(', ');
  const country = schedule.holidayCountry ? `, public holidays ${schedule.holidayCountry}` : '';
  const holidays = schedule.holidays ? `, holidays ${schedule.holidays.join(', ')}` : '';
  return `${label} ${schedule.start}–${schedule.end} (${schedule.timeZone})${country}${holidays}`;
}

export function countedTimeLine(schedule: WorkSchedule): string {
  const side = schedule.outsideHours ? 'counting outside' : 'working time:';
  return `${side} ${describeSchedule(schedule)}`;
}

function summaryOf(schedule: WorkSchedule): string {
  return schedule.outsideHours ? countedTimeLine(schedule) : describeSchedule(schedule);
}

interface ScheduleSummaryProps {
  settings: DashboardSettings;
  onEdit(): void;
}

export function ScheduleSummary({ settings, onEdit }: ScheduleSummaryProps) {
  const { workSchedule } = shownSettings(settings);
  return (
    <div className="field schedule-summary">
      <span className="label">Work schedule</span>
      <span>{workSchedule === 'off' ? 'Off: every hour counts' : summaryOf(workSchedule)}</span>
      <button type="button" className="chip" onClick={onEdit}>
        Edit work schedule
      </button>
    </div>
  );
}
