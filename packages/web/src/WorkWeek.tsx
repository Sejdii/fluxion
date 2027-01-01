import type { Weekday, WorkSchedule } from '@fluxion/insight';
import { areHours, WEEKDAYS } from '#src/dashboard-settings.ts';
import { DAY_LABELS } from '#src/ScheduleSummary.tsx';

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
const MINUTES_PER_HOUR = 60;
const TICKS = ['00', '06', '12', '18', '24'];

interface Span {
  from: number;
  to: number;
}

const CLOCK_DAY: Span = { from: 0, to: HOURS_PER_CLOCK_DAY };

function hoursOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours + minutes / MINUTES_PER_HOUR;
}

export function countedHoursPerDay(schedule: WorkSchedule | undefined): number {
  if (!schedule) return HOURS_PER_CLOCK_DAY;
  if (!areHours(schedule.start, schedule.end)) return 0;
  const working = hoursOf(schedule.end) - hoursOf(schedule.start);
  return schedule.outsideHours ? HOURS_PER_CLOCK_DAY - working : working;
}

export function formatCounted(hours: number): string {
  const total = Math.round(hours * MINUTES_PER_HOUR);
  const whole = Math.floor(total / MINUTES_PER_HOUR);
  const minutes = total % MINUTES_PER_HOUR;
  if (minutes === 0) return `${whole}h`;
  return whole === 0 ? `${minutes}m` : `${whole}h ${minutes}m`;
}

function jobHoursOn(day: Weekday, schedule: WorkSchedule): Span | null {
  if (!schedule.days.includes(day) || !areHours(schedule.start, schedule.end)) return null;
  return { from: hoursOf(schedule.start), to: hoursOf(schedule.end) };
}

function countedOn(day: Weekday, schedule: WorkSchedule | undefined): Span[] {
  if (!schedule) return [CLOCK_DAY];
  const job = jobHoursOn(day, schedule);
  if (!schedule.outsideHours) return job ? [job] : [];
  if (!schedule.days.includes(day)) return [CLOCK_DAY];
  if (!job) return [];
  const around = [
    { from: CLOCK_DAY.from, to: job.from },
    { from: job.to, to: CLOCK_DAY.to },
  ];
  return around.filter(({ from, to }) => to > from);
}

const percentOfDay = (hours: number) => `${(hours / HOURS_PER_CLOCK_DAY) * 100}%`;

function Band({ className, span: { from, to } }: { className: string; span: Span }) {
  return <span className={className} style={{ left: percentOfDay(from), width: percentOfDay(to - from) }} />;
}

interface DayProps {
  day: Weekday;
  draft: WorkSchedule;
  on: boolean;
  onToggle(day: Weekday): void;
}

function Day({ day, draft, on, onToggle }: DayProps) {
  const counted = countedOn(day, on ? draft : undefined);
  const job = on && draft.outsideHours ? jobHoursOn(day, draft) : null;
  const hours = counted.reduce((sum, { from, to }) => sum + to - from, 0);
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
        {counted.map((span) => (
          <Band key={span.from} className="week-counted" span={span} />
        ))}
        {job ? <Band className="week-job" span={job} /> : null}
      </span>
      <span className="week-hours num">{formatCounted(hours)}</span>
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
      {on && draft.outsideHours ? <p className="week-key muted">Hatched: your job hours, not counted.</p> : null}
    </div>
  );
}
