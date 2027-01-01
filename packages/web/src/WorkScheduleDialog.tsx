import type { RequestedWorkSchedule, Weekday, WorkSchedule } from '@fluxion/insight';
import { useId, useState } from 'react';
import {
  defaultSchedule,
  scheduleProblem,
  shownSettings,
  WEEKDAYS,
  withOutsideHours,
  type DashboardSettings,
} from '#src/dashboard-settings.ts';
import { Holidays, type HolidayPlacesProps } from '#src/Holidays.tsx';
import { useEscape } from '#src/useEscape.ts';
import { countedHoursPerDay, formatCounted, WorkWeek } from '#src/WorkWeek.tsx';

interface FieldsProps {
  schedule: WorkSchedule;
  onChange(schedule: WorkSchedule): void;
}

function timeZonesWith(current: string): string[] {
  const known = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return known.includes(current) ? known : [current, ...known];
}

function Hours({ schedule, onChange }: FieldsProps) {
  return (
    <fieldset className="field">
      <legend className="label">Work hours</legend>
      <div className="field dates">
        <label>
          <span className="label">Start</span>
          <input
            type="time"
            value={schedule.start}
            onChange={(event) => onChange({ ...schedule, start: event.target.value })}
          />
        </label>
        <label>
          <span className="label">End</span>
          <input
            type="time"
            value={schedule.end}
            onChange={(event) => onChange({ ...schedule, end: event.target.value })}
          />
        </label>
      </div>
    </fieldset>
  );
}

function TimeZone({ schedule, onChange }: FieldsProps) {
  return (
    <label className="field">
      <span className="label">Time zone</span>
      <select value={schedule.timeZone} onChange={(event) => onChange({ ...schedule, timeZone: event.target.value })}>
        {timeZonesWith(schedule.timeZone).map((zone) => (
          <option key={zone} value={zone}>
            {zone}
          </option>
        ))}
      </select>
    </label>
  );
}

const SIDES = [
  { outside: false, title: 'Count during my work hours', who: 'A team measuring its working time.' },
  { outside: true, title: 'Count outside my work hours', who: 'A side project done after your job.' },
];

function Sides({ schedule, on, onChange }: FieldsProps & { on: boolean }) {
  const name = useId();
  return (
    <fieldset className="sides" disabled={!on}>
      <legend className="label">Count time</legend>
      {SIDES.map(({ outside, title, who }) => (
        <label key={title} className="side-card">
          <input
            type="radio"
            name={name}
            checked={outside === (schedule.outsideHours === true)}
            onChange={() => onChange(withOutsideHours(schedule, outside))}
          />
          <span>
            <b>{title}</b>
            <span className="muted">{who}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function effectsOf(schedule: WorkSchedule | undefined): string[] {
  const hours = countedHoursPerDay(schedule);
  const day = hours > 0 ? [`A review duration of “1 day” is ${formatCounted(hours)} of counted time.`] : [];
  if (!schedule) return ['Every hour of the clock counts.', ...day, 'Daily views use all seven days.'];
  if (schedule.outsideHours)
    return [
      ...day,
      'Non-work days and holidays count in full.',
      'Daily views use all seven days, holidays included.',
      'The weekly heatmap leaves out, and counts apart, PRs inside your job hours.',
    ];
  return [
    ...day,
    'Non-work days and holidays count no time.',
    'Daily periods, the daily rate, the weekly and calendar heatmaps and the weekday breakdown use your work days only, without holidays.',
  ];
}

function Effects({ schedule }: { schedule: WorkSchedule | undefined }) {
  const titleId = useId();
  return (
    <section className="effects" aria-labelledby={titleId}>
      <h3 id={titleId} className="label">
        What this changes
      </h3>
      <ul>
        {effectsOf(schedule).map((effect) => (
          <li key={effect}>{effect}</li>
        ))}
      </ul>
    </section>
  );
}

function useDraft(applied: RequestedWorkSchedule) {
  const [on, setOn] = useState(applied !== 'off');
  const [schedule, setSchedule] = useState(() => (applied === 'off' ? defaultSchedule() : applied));
  const toggleDay = (day: Weekday) =>
    setSchedule({
      ...schedule,
      days: WEEKDAYS.filter((each) => (each === day ? !schedule.days.includes(day) : schedule.days.includes(each))),
    });
  return { on, setOn, schedule, setSchedule, toggleDay };
}

interface BodyProps extends HolidayPlacesProps {
  draft: ReturnType<typeof useDraft>;
}

function Body({ draft, ...placesProps }: BodyProps) {
  const { on, setOn, schedule, setSchedule, toggleDay } = draft;
  return (
    <div className="modal-body">
      <label className="check">
        <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} />
        Use a work schedule
      </label>
      <div className="schedule-columns">
        <div className="schedule-main">
          <Sides schedule={schedule} on={on} onChange={setSchedule} />
          <WorkWeek draft={schedule} on={on} onToggle={toggleDay} />
        </div>
        <div className="schedule-side">
          <fieldset className="schedule-fields" disabled={!on}>
            <Hours schedule={schedule} onChange={setSchedule} />
            <TimeZone schedule={schedule} onChange={setSchedule} />
            <Holidays schedule={schedule} onChange={setSchedule} {...placesProps} />
          </fieldset>
          <Effects schedule={on ? schedule : undefined} />
        </div>
      </div>
    </div>
  );
}

interface FooterProps {
  problem: string | null;
  onApply(): void;
  onClose(): void;
}

function Footer({ problem, onApply, onClose }: FooterProps) {
  const problemId = useId();
  return (
    <footer className="modal-foot">
      <button
        type="button"
        className="apply"
        disabled={problem !== null}
        aria-describedby={problem ? problemId : undefined}
        onClick={onApply}
      >
        Apply
      </button>
      <button type="button" className="link-button" onClick={onClose}>
        Cancel
      </button>
      {problem ? <p id={problemId}>{problem}</p> : null}
    </footer>
  );
}

interface WorkScheduleDialogProps extends HolidayPlacesProps {
  settings: DashboardSettings;
  onApply(schedule: RequestedWorkSchedule): void;
  onClose(): void;
}

export function WorkScheduleDialog({ settings, onApply, onClose, ...placesProps }: WorkScheduleDialogProps) {
  const draft = useDraft(shownSettings(settings).workSchedule);
  const titleId = useId();
  useEscape(onClose);
  return (
    <>
      <div className="scrim" data-testid="scrim" onClick={onClose} />
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <h2 id={titleId}>Work schedule</h2>
          <button type="button" className="link-button" aria-label="Close" onClick={onClose} autoFocus>
            ✕
          </button>
        </header>
        <Body draft={draft} {...placesProps} />
        <Footer
          problem={draft.on ? scheduleProblem(draft.schedule) : null}
          onApply={() => onApply(draft.on ? draft.schedule : 'off')}
          onClose={onClose}
        />
      </section>
    </>
  );
}
