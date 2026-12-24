import type { RepositoryOption } from '@fluxion/core';
import { useId, useState } from 'react';
import { calendarToday, calendarZone } from './calendar-today.js';
import { Settings } from './Settings.js';
import { groupByHost, toggledRepositories } from './repositories.js';
import { areSettingsValid, settingsKey } from './dashboard-settings.js';
import {
  agentChoicesOf,
  applyChoice,
  isDayPeriodAllowed,
  snapToYears,
  yearChoices,
  yearRange,
  yearsOf,
  type Period,
  type Query,
  type Range,
} from './query.js';

const PERIOD_LABELS: Record<Period, string> = {
  daily: 'Day',
  weekly: 'Week',
  monthly: 'Month',
  yearly: 'Year',
  sprint: 'Sprint',
};
const PERIOD_CHOICES = Object.keys(PERIOD_LABELS) as Period[];

interface ControlsProps {
  options: RepositoryOption[];
  applied: Query;
  dayPeriodMaxMonths: number;
  today: Date;
  serverTimeZone?: string | null;
  onApply(query: Query): void;
  disabled: boolean;
  initiallyOpen?: boolean;
  reviews?: boolean;
}

interface RepositoriesProps {
  options: RepositoryOption[];
  repos: string[];
  onChange(repos: string[]): void;
}

function RepositoryChoices({ shown, options, repos, onChange }: RepositoriesProps & { shown: RepositoryOption[] }) {
  return shown.map((option) => (
    <label key={option.path} className="check">
      <input
        type="checkbox"
        checked={repos.includes(option.path)}
        onChange={() => onChange(toggledRepositories(options, repos, option.path))}
      />
      {option.name}
    </label>
  ));
}

function Repositories(props: RepositoriesProps) {
  const groups = groupByHost(props.options);
  return (
    <fieldset className="field">
      <legend className="label">Repositories</legend>
      {groups.length > 1 ? (
        groups.map(({ host, options: onHost }) => (
          <fieldset key={host ?? ''} className="field">
            <legend className="muted">{host ?? 'No remote'}</legend>
            <RepositoryChoices {...props} shown={onHost} />
          </fieldset>
        ))
      ) : (
        <RepositoryChoices {...props} shown={props.options} />
      )}
    </fieldset>
  );
}

function Dates({ draft, onChange }: { draft: Query; onChange(change: Partial<Query>): void }) {
  return (
    <div className="field dates">
      <label>
        <span className="label">From</span>
        <input type="date" value={draft.since} onChange={(event) => onChange({ since: event.target.value })} />
      </label>
      <label>
        <span className="label">To</span>
        <input type="date" value={draft.until} onChange={(event) => onChange({ until: event.target.value })} />
      </label>
    </div>
  );
}

function Years({ draft, today, onChange }: { draft: Query; today: Date; onChange(range: Range): void }) {
  const years = yearChoices(today);
  const { from, to } = yearsOf(draft);
  const select = (label: string, value: number, rangeFor: (year: number) => Range) => (
    <label>
      <span className="label">{label}</span>
      <select value={value} onChange={(event) => onChange(rangeFor(Number(event.target.value)))}>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="field dates">
      {select('From', from, (year) => yearRange(year, to, today))}
      {select('To', to, (year) => yearRange(from, year, today))}
    </div>
  );
}

interface PeriodsProps {
  applied: Query;
  dayAllowed: boolean;
  maxMonths: number;
  disabled: boolean;
  onPick(period: Period): void;
}

function Periods({ applied, dayAllowed, maxMonths, disabled, onPick }: PeriodsProps) {
  return (
    <>
      <div role="group" aria-label="Period" className="seg">
        {PERIOD_CHOICES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={applied.period === value}
            disabled={disabled || (value === 'daily' && !dayAllowed)}
            onClick={() => onPick(value)}
          >
            {PERIOD_LABELS[value]}
          </button>
        ))}
      </div>
      {dayAllowed ? null : <span className="day-hint">Day needs a range of {maxMonths} months or less</span>}
    </>
  );
}

function isApplicable(draft: Query, applied: Query): boolean {
  const changed =
    draft.repos.join() !== applied.repos.join() ||
    draft.since !== applied.since ||
    draft.until !== applied.until ||
    settingsKey(draft) !== settingsKey(applied) ||
    agentChoicesOf(draft).includeAgents !== agentChoicesOf(applied).includeAgents;
  return (
    changed &&
    draft.repos.length > 0 &&
    draft.since !== '' &&
    draft.until !== '' &&
    draft.since <= draft.until &&
    areSettingsValid(draft)
  );
}

interface PanelProps {
  id: string;
  options: RepositoryOption[];
  draft: Query;
  applied: Query;
  today: Date;
  disabled: boolean;
  reviews: boolean;
  onChange(change: Partial<Query>): void;
  onApply(): void;
  onClose(): void;
}

function SettingsPanel(props: PanelProps) {
  const { id, options, draft, applied, today, disabled, reviews, onChange, onApply, onClose } = props;
  const agents = {
    included: agentChoicesOf(draft).includeAgents,
    onChange: (includeAgents: boolean) => onChange({ includeAgents }),
  };
  return (
    <section
      id={id}
      className="settings-panel"
      aria-label="Settings"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <fieldset className="controls-body" disabled={disabled}>
        <Repositories options={options} repos={draft.repos} onChange={(repos) => onChange({ repos })} />
        {applied.period === 'yearly' ? (
          <Years draft={draft} today={today} onChange={onChange} />
        ) : (
          <Dates draft={draft} onChange={onChange} />
        )}
        <Settings settings={draft} onChange={onChange} agents={reviews ? agents : undefined} />
        <button className="apply" disabled={!isApplicable(draft, applied)} onClick={onApply}>
          Apply
        </button>
      </fieldset>
    </section>
  );
}

function SettingsButton({ open, panelId, onToggle }: { open: boolean; panelId: string; onToggle(): void }) {
  return (
    <button
      type="button"
      className="chip settings-button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
    >
      <span aria-hidden="true">⚙ </span>Settings
    </button>
  );
}

function useControls({
  applied,
  dayPeriodMaxMonths,
  today,
  serverTimeZone = null,
  onApply,
  initiallyOpen = false,
}: ControlsProps) {
  const [draft, setDraft] = useState<Query>(applied);
  const [open, setOpen] = useState(initiallyOpen);
  const panelId = useId();
  const change = (partial: Partial<Query>) => setDraft((previous) => ({ ...previous, ...partial }));
  const todayFor = ({ workSchedule }: Query) => calendarToday(today, calendarZone(workSchedule, serverTimeZone));
  const apply = () => {
    setOpen(false);
    const { includeAgents } = agentChoicesOf(draft);
    const chosen = { ...draft, period: applied.period, ...agentChoicesOf(applied), includeAgents };
    onApply(applyChoice(chosen, dayPeriodMaxMonths, todayFor(draft)));
  };
  const pickPeriod = (period: Period) => {
    const snapped = period === 'yearly' ? snapToYears(applied, todayFor(applied)) : {};
    change(snapped);
    onApply({ ...applied, ...snapped, period });
  };
  const dayAllowed = isDayPeriodAllowed(draft, dayPeriodMaxMonths) && isDayPeriodAllowed(applied, dayPeriodMaxMonths);
  return { draft, open, setOpen, change, today: todayFor(draft), apply, pickPeriod, dayAllowed, panelId };
}

export function Controls(props: ControlsProps) {
  const { options, applied, dayPeriodMaxMonths, disabled, reviews = true } = props;
  const { draft, open, setOpen, change, today, apply, pickPeriod, dayAllowed, panelId } = useControls(props);
  return (
    <>
      <Periods
        applied={applied}
        dayAllowed={dayAllowed}
        maxMonths={dayPeriodMaxMonths}
        disabled={disabled}
        onPick={pickPeriod}
      />
      <SettingsButton open={open} panelId={panelId} onToggle={() => setOpen(!open)} />
      {open ? (
        <SettingsPanel
          id={panelId}
          options={options}
          draft={draft}
          applied={applied}
          today={today}
          disabled={disabled}
          reviews={reviews}
          onChange={change}
          onApply={apply}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
