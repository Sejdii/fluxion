import type { AgentEntry } from '@fluxion/people';
import { useState, type SyntheticEvent } from 'react';
import { Drawer } from './Drawer.tsx';

export interface AgentListControls {
  onAdd(entry: string): void;
  onRemove(entry: string): void;
  onReset(): void;
}

function originOf({ builtIn, disabled }: AgentEntry): string {
  if (disabled) return 'built in, disabled';
  return builtIn ? 'built in' : 'added';
}

function actionOf({ builtIn, disabled }: AgentEntry): string {
  if (disabled) return 'Enable';
  return builtIn ? 'Disable' : 'Remove';
}

function Entry({ agent, controls }: { agent: AgentEntry; controls: AgentListControls }) {
  const action = actionOf(agent);
  const run = agent.disabled ? controls.onAdd : controls.onRemove;
  return (
    <li className={agent.disabled ? 'agent disabled' : 'agent'}>
      <span className="agent-name">{agent.entry}</span>
      <span className="muted">{originOf(agent)}</span>
      <button
        type="button"
        className="link-button"
        aria-label={`${action} ${agent.entry}`}
        onClick={() => run(agent.entry)}
      >
        {action}
      </button>
    </li>
  );
}

function AddForm({ onAdd }: { onAdd(entry: string): void }) {
  const [entry, setEntry] = useState('');
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onAdd(entry);
    setEntry('');
  };
  return (
    <form className="agent-form" onSubmit={submit}>
      <label>
        <span className="label">GitHub login or commit email</span>
        <input value={entry} onChange={(event) => setEntry(event.target.value)} />
      </label>
      <button type="submit" className="apply" disabled={entry.trim() === ''}>
        Add agent
      </button>
    </form>
  );
}

function Editor({ entries, controls }: { entries: AgentEntry[]; controls: AgentListControls }) {
  return (
    <>
      <ul className="agent-list">
        {entries.map((agent) => (
          <Entry key={agent.entry} agent={agent} controls={controls} />
        ))}
      </ul>
      <AddForm onAdd={controls.onAdd} />
      <button type="button" className="link-button" onClick={controls.onReset}>
        Reset to built-in
      </button>
    </>
  );
}

function IncludeAgents({ included, onChange }: { included: boolean; onChange(included: boolean): void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={included} onChange={(event) => onChange(event.target.checked)} />
      Count agents as human reviewers
    </label>
  );
}

interface AgentListDrawerProps extends AgentListControls {
  entries: AgentEntry[] | null;
  included: boolean;
  error: string | null;
  onInclude(included: boolean): void;
  onClose(): void;
}

export function AgentListDrawer({ entries, included, error, onInclude, onClose, ...controls }: AgentListDrawerProps) {
  return (
    <Drawer label="Agent list" onClose={onClose}>
      <h2 className="label">Agent list</h2>
      {error ? <p role="alert">{error}</p> : null}
      <IncludeAgents included={included} onChange={onInclude} />
      <div className="agent-panel">
        {entries ? <Editor entries={entries} controls={controls} /> : null}
        {entries || error ? null : <p className="muted">Loading…</p>}
      </div>
    </Drawer>
  );
}
