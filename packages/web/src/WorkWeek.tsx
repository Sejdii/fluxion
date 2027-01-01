import type { Weekday, WorkSchedule } from '@fluxion/insight';
import { scheduleProblem, WEEKDAYS } from '#src/dashboard-settings.ts';
import { DAY_LABELS } from '#src/ScheduleSummary.tsx';
import { workingDayOf } from '#src/working-day.ts';

const DAY_NAMES: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};
const HOURS_PER_CLOCK_DAY = 24;
const TICKS = ['00', '06', '12', '18', '24'];

interface Counted {
  from: number;
  hours: number;
}

export function countedHoursPerDay(schedule: WorkSchedule | undefined): number {
  if (schedule && scheduleProblem({ ...schedule, days: WEEKDAYS })) return 0;
  return Number(workingDayOf(schedule).hours.toFixed(1));
}

function countedOn(day: Weekday, schedule: WorkSchedule | undefined): Counted | null {
  if (!schedule) return { from: 0, hours: HOURS_PER_CLOCK_DAY };
  const hours = countedHoursPerDay(schedule);
  if (!schedule.days.includes(day) || hours === 0) return null;
  const [startHour = 0, startMinute = 0] = schedule.start.split(':').map(Number);
  return { from: startHour + startMinute / 60, hours: workingDayOf(schedule).hours };
}

const percentOfDay = (hours: number) => `${(hours / HOURS_PER_CLOCK_DAY) * 100}%`;

interface DayProps {
  day: Weekday;
  draft: WorkSchedule;
  on: boolean;
  onToggle(day: Weekday): void;
}

function Day({ day, draft, on, onToggle }: DayProps) {
  const counted = countedOn(day, on ? draft : undefined);
  return (
    <div role="group" aria-label={DAY_NAMES[day]} className="week-day">
      <button
        type="button"
        className="day-toggle"
        aria-label={DAY_NAMES[day]}
        aria-pressed={draft.days.includes(day)}
        disabled={!on}
        onClick={() => onToggle(day)}
      >
        {DAY_LABELS[day]}
      </button>
      <span className="week-bar" aria-hidden="true">
        {counted ? (
          <span
            className="week-counted"
            style={{ left: percentOfDay(counted.from), width: percentOfDay(counted.hours) }}
          />
        ) : null}
      </span>
      <span className="week-hours num">{counted ? Number(counted.hours.toFixed(1)) : 0}h</span>
    </div>
  );
}

export function WorkWeek({ draft, on, onToggle }: Omit<DayProps, 'day'>) {
  return (
    <div className="week">
      <div className="week-ticks muted" aria-hidden="true">
        {TICKS.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>
      {WEEKDAYS.map((day) => (
        <Day key={day} day={day} draft={draft} on={on} onToggle={onToggle} />
      ))}
    </div>
  );
}
