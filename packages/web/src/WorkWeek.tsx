import type { Weekday, WorkSchedule } from '@fluxion/insight';
import { areHours, WEEKDAYS } from '#src/dashboard-settings.ts';
import { DAY_LABELS } from '#src/ScheduleSummary.tsx';
import { HOURS_PER_CLOCK_DAY, MINUTES_PER_HOUR, minutesOf, percentOfDay } from '#src/work-time.ts';
import { WorkHandle } from '#src/WorkHandle.tsx';

const DAY_NAMES: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};
const TICKS = ['00', '06', '12', '18', '24'];

interface Counted {
  from: number;
  hours: number;
}

const hoursOf = (time: string) => minutesOf(time) / MINUTES_PER_HOUR;

export function countedHoursPerDay(schedule: WorkSchedule | undefined): number {
  if (!schedule) return HOURS_PER_CLOCK_DAY;
  return areHours(schedule.start, schedule.end) ? hoursOf(schedule.end) - hoursOf(schedule.start) : 0;
}

export function formatCounted(hours: number): string {
  const total = Math.round(hours * MINUTES_PER_HOUR);
  const whole = Math.floor(total / MINUTES_PER_HOUR);
  const minutes = total % MINUTES_PER_HOUR;
  if (minutes === 0) return `${whole}h`;
  return whole === 0 ? `${minutes}m` : `${whole}h ${minutes}m`;
}

function countedOn(day: Weekday, schedule: WorkSchedule | undefined): Counted | null {
  if (!schedule) return { from: 0, hours: HOURS_PER_CLOCK_DAY };
  const hours = countedHoursPerDay(schedule);
  if (!schedule.days.includes(day) || hours === 0) return null;
  return { from: hoursOf(schedule.start), hours };
}

interface DayProps {
  day: Weekday;
  draft: WorkSchedule;
  on: boolean;
  onToggle(day: Weekday): void;
  onChange(schedule: WorkSchedule): void;
}

const EDGES = ['start', 'end'] as const;

function Handles({ day, draft, on, onChange }: Omit<DayProps, 'onToggle'>) {
  if (!on || !draft.days.includes(day)) return null;
  return EDGES.filter((edge) => draft[edge] !== '').map((edge) => (
    <WorkHandle key={edge} dayName={DAY_NAMES[day]} edge={edge} schedule={draft} onChange={onChange} />
  ));
}

function Bar({ counted, ...handlesProps }: Omit<DayProps, 'onToggle'> & { counted: Counted | null }) {
  return (
    <span className="week-bar">
      {counted ? (
        <span
          aria-hidden="true"
          className="week-counted"
          style={{
            left: percentOfDay(counted.from * MINUTES_PER_HOUR),
            width: percentOfDay(counted.hours * MINUTES_PER_HOUR),
          }}
        />
      ) : null}
      <Handles {...handlesProps} />
    </span>
  );
}

function Day({ day, draft, on, onToggle, onChange }: DayProps) {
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
      <Bar counted={counted} day={day} draft={draft} on={on} onChange={onChange} />
      <span className="week-hours num">{formatCounted(counted?.hours ?? 0)}</span>
    </div>
  );
}

export function WorkWeek({ draft, on, onToggle, onChange }: Omit<DayProps, 'day'>) {
  return (
    <div className="week">
      <div className="week-ticks muted" aria-hidden="true">
        {TICKS.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>
      {WEEKDAYS.map((day) => (
        <Day key={day} day={day} draft={draft} on={on} onToggle={onToggle} onChange={onChange} />
      ))}
    </div>
  );
}
