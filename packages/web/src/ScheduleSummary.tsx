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

const DURING_WORK_HOURS = {
  linePrefix: 'working time:',
  summaryPrefix: '',
  hoursNote: 'working hours',
  effects: [
    'Non-work days and holidays count no time.',
    'Daily periods, the daily rate, the weekly and calendar heatmaps and the weekday breakdown use your work days only, without holidays.',
  ],
};

const OUTSIDE_WORK_HOURS: typeof DURING_WORK_HOURS = {
  linePrefix: 'counting outside',
  summaryPrefix: 'counting outside ',
  hoursNote: 'outside hours',
  effects: [
    'Non-work days and holidays count in full.',
    'Daily views use all seven days, holidays included.',
    'The weekly heatmap leaves out, and counts apart, PRs inside your job hours.',
  ],
};

export function countedTimeWording(schedule: WorkSchedule): typeof DURING_WORK_HOURS {
  return schedule.outsideHours ? OUTSIDE_WORK_HOURS : DURING_WORK_HOURS;
}

export function countedTimeLine(schedule: WorkSchedule): string {
  return `${countedTimeWording(schedule).linePrefix} ${describeSchedule(schedule)}`;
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
      <span>
        {workSchedule === 'off'
          ? 'Off: every hour counts'
          : `${countedTimeWording(workSchedule).summaryPrefix}${describeSchedule(workSchedule)}`}
      </span>
      <button type="button" className="chip" onClick={onEdit}>
        Edit work schedule
      </button>
    </div>
  );
}
