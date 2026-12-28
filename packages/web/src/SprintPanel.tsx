import type { ShownSprint } from '@fluxion/insight';
import { useState, type SyntheticEvent } from 'react';
import { canSaveSprint, sprintDraftProblem } from '#src/sprint-draft.ts';

interface SprintPanelProps {
  sprint: ShownSprint | null;
  error: string | null;
  disabled: boolean;
  onSave(start: string, end: string): void;
}

function Shown({ sprint, disabled, onEdit }: { sprint: ShownSprint; disabled: boolean; onEdit(): void }) {
  const { current, days } = sprint;
  return (
    <>
      <span className="sprint-span">
        <span className="label">Current sprint</span> {current.since} to {current.until}
      </span>
      <span className="muted">repeats every {days} days</span>
      <button type="button" className="chip" disabled={disabled} onClick={onEdit}>
        Edit sprint
      </button>
    </>
  );
}

interface FormProps {
  initial: { start: string; end: string };
  disabled: boolean;
  serverError: string | null;
  onSave(start: string, end: string): void;
  onCancel: (() => void) | null;
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <span className="sprint-problem" role="alert">
      {text}
    </span>
  ) : null;
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange(value: string): void }) {
  return (
    <label>
      <span className="label">{label}</span>
      <input type="date" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Form({ initial, disabled, serverError, onSave, onCancel }: FormProps) {
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (canSaveSprint(start, end)) onSave(start, end);
  };
  return (
    <form className="sprint-form" onSubmit={submit}>
      <DateField label="Sprint start" value={start} onChange={setStart} />
      <DateField label="Sprint end" value={end} onChange={setEnd} />
      <button type="submit" className="apply" disabled={disabled || !canSaveSprint(start, end)}>
        Save sprint
      </button>
      {onCancel ? (
        <button type="button" className="chip" onClick={onCancel}>
          Cancel
        </button>
      ) : null}
      <Problem text={sprintDraftProblem(start, end) ?? serverError} />
    </form>
  );
}

export function SprintPanel({ sprint, error, disabled, onSave }: SprintPanelProps) {
  const [editing, setEditing] = useState(false);
  const save = (start: string, end: string) => {
    setEditing(false);
    onSave(start, end);
  };
  if (sprint && !editing)
    return (
      <section className="sprint-panel" aria-label="Sprint">
        <Shown sprint={sprint} disabled={disabled} onEdit={() => setEditing(true)} />
        <Problem text={error} />
      </section>
    );
  const initial = { start: sprint?.sprint.start ?? '', end: sprint?.sprint.end ?? '' };
  return (
    <section className="sprint-panel" aria-label="Sprint">
      <Form
        initial={initial}
        disabled={disabled}
        serverError={error}
        onSave={save}
        onCancel={sprint ? () => setEditing(false) : null}
      />
    </section>
  );
}
