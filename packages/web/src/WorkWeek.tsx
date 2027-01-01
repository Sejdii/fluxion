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

interface Span {
  from: number;
  to: number;
}

const CLOCK_DAY: Span = { from: 0, to: HOURS_PER_CLOCK_DAY };

const hoursOf = (time: string) => minutesOf(time) / MINUTES_PER_HOUR;

function jobHoursOf({ start, end }: WorkSchedule): Span | null {
  return areHours(start, end) ? { from: hoursOf(start), to: hoursOf(end) } : null;
}

function countedSpans(schedule: WorkSchedule | undefined, isWorkDay: boolean): Span[] {
  if (!schedule) return [CLOCK_DAY];
  if (!isWorkDay) return schedule.outsideHours ? [CLOCK_DAY] : [];
  const job = jobHoursOf(schedule);
  if (!job) return [];
  if (!schedule.outsideHours) return [job];
  const around = [
    { from: CLOCK_DAY.from, to: job.from },
    { from: job.to, to: CLOCK_DAY.to },
  ];
  return around.filter(({ from, to }) => to > from);
}

function hoursIn(spans: Span[]): number {
  return spans.reduce((sum, { from, to }) => sum + to - from, 0);
}

export function countedHoursPerDay(schedule: WorkSchedule | undefined): number {
  return hoursIn(countedSpans(schedule, true));
}

export function formatCounted(hours: number): string {
  const total = Math.round(hours * MINUTES_PER_HOUR);
  const whole = Math.floor(total / MINUTES_PER_HOUR);
  const minutes = total % MINUTES_PER_HOUR;
  if (minutes === 0) return `${whole}h`;
  return whole === 0 ? `${minutes}m` : `${whole}h ${minutes}m`;
}

function Band({ className, span: { from, to } }: { className: string; span: Span }) {
  const left = percentOfDay(from * MINUTES_PER_HOUR);
  const width = percentOfDay((to - from) * MINUTES_PER_HOUR);
  return <span aria-hidden="true" className={className} style={{ left, width }} />;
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

function Bar({ counted, ...handlesProps }: Omit<DayProps, 'onToggle'> & { counted: Span[] }) {
  const { day, draft, on } = handlesProps;
  const job = on && draft.outsideHours && draft.days.includes(day) ? jobHoursOf(draft) : null;
  return (
    <span className="week-bar">
      {counted.map((span) => (
        <Band key={span.from} className="week-counted" span={span} />
      ))}
      {job ? <Band className="week-job" span={job} /> : null}
      <Handles {...handlesProps} />
    </span>
  );
}

function Day({ day, draft, on, onToggle, onChange }: DayProps) {
  const counted = countedSpans(on ? draft : undefined, draft.days.includes(day));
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
      <span className="week-hours num">{formatCounted(hoursIn(counted))}</span>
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
      {on && draft.outsideHours ? <p className="week-key muted">Hatched: your job hours, not counted.</p> : null}
    </div>
  );
}
