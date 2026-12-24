import type { AgentEntry, DashboardMetric } from '@fluxion/core';
import { useState, type ReactNode, type SyntheticEvent } from 'react';

export interface AgentControls {
  entries: AgentEntry[] | null;
  error: string | null;
  onMode(onlyAuthor: boolean): void;
  onIncludeAgents(includeAgents: boolean): void;
  onShow(): void;
  onAdd(entry: string): void;
  onRemove(entry: string): void;
  onReset(): void;
}

const MODES = [
  { label: 'Include co-authored', onlyAuthor: false },
  { label: 'Only author', onlyAuthor: true },
];

interface AgentPartProps {
  metric: DashboardMetric;
  controls: AgentControls | undefined;
}

function readsAgents({ onlyAuthor, includeAgents }: DashboardMetric): boolean {
  return onlyAuthor !== undefined || includeAgents !== undefined;
}

function SwitchRow({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="switches">
      <div className="seg" {...(label ? { role: 'group', 'aria-label': label } : {})}>
        {children}
      </div>
    </div>
  );
}

export function AgentModeSwitch({ metric, controls }: AgentPartProps) {
  if (!controls || metric.onlyAuthor === undefined) return null;
  return (
    <SwitchRow label="Counting">
      {MODES.map(({ label, onlyAuthor }) => (
        <button
          key={label}
          type="button"
          aria-pressed={metric.onlyAuthor === onlyAuthor}
          onClick={() => controls.onMode(onlyAuthor)}
        >
          {label}
        </button>
      ))}
    </SwitchRow>
  );
}

export function IncludeAgentsSwitch({ metric, controls }: AgentPartProps) {
  const { includeAgents } = metric;
  if (!controls || includeAgents === undefined) return null;
  return (
    <SwitchRow>
      <button type="button" aria-pressed={includeAgents} onClick={() => controls.onIncludeAgents(!includeAgents)}>
        Include agents
      </button>
    </SwitchRow>
  );
}

function originOf({ builtIn, disabled }: AgentEntry): string {
  if (disabled) return 'built in, disabled';
  return builtIn ? 'built in' : 'added';
}

function actionOf({ builtIn, disabled }: AgentEntry): string {
  if (disabled) return 'Enable';
  return builtIn ? 'Disable' : 'Remove';
}

function Entry({ agent, controls }: { agent: AgentEntry; controls: AgentControls }) {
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

function Editor({ entries, controls }: { entries: AgentEntry[]; controls: AgentControls }) {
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

export function AgentListPanel({ metric, controls }: AgentPartProps) {
  if (!controls || !readsAgents(metric)) return null;
  return <AgentList controls={controls} />;
}

function AgentList({ controls }: { controls: AgentControls }) {
  const [open, setOpen] = useState(false);
  const toggle = () => {
    if (!open) controls.onShow();
    setOpen(!open);
  };
  return (
    <section className="agent-panel" aria-label="Agent list">
      <button type="button" className="chip" aria-expanded={open} onClick={toggle}>
        Agent list
      </button>
      {controls.error ? <p role="alert">{controls.error}</p> : null}
      {open && controls.entries ? <Editor entries={controls.entries} controls={controls} /> : null}
    </section>
  );
}
