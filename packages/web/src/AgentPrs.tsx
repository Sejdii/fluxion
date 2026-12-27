import type { GroupMetric as DashboardMetric } from '@fluxion/insight';

export interface AgentControls {
  error: string | null;
  onMode(onlyAuthor: boolean): void;
  onManage(): void;
}

const MODES = [
  { label: 'Include co-authored', onlyAuthor: false },
  { label: 'Only author', onlyAuthor: true },
];

interface AgentPartProps {
  metric: DashboardMetric;
  controls: AgentControls | undefined;
}

function readsAgents({ options }: DashboardMetric): boolean {
  return options?.onlyAuthor !== undefined || options?.includeAgents !== undefined;
}

export function AgentModeSwitch({ metric, controls }: AgentPartProps) {
  const counted = metric.options?.onlyAuthor;
  if (!controls || counted === undefined) return null;
  return (
    <div className="switches">
      <div className="seg" role="group" aria-label="Counting">
        {MODES.map(({ label, onlyAuthor }) => (
          <button
            key={label}
            type="button"
            aria-pressed={counted === onlyAuthor}
            onClick={() => controls.onMode(onlyAuthor)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ManageAgents({ metric, controls }: AgentPartProps) {
  if (!controls || !readsAgents(metric)) return null;
  return (
    <section className="agent-panel" aria-label="Agents">
      <button type="button" className="chip" onClick={controls.onManage}>
        Manage agents
      </button>
      {controls.error ? <p role="alert">{controls.error}</p> : null}
    </section>
  );
}
