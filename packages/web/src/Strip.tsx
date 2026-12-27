import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import { drawnViewOf } from './drawn-view.ts';
import { formatValue, NO_VALUE, PARTIAL_LABEL } from './format.ts';
import { agentTallyOf, hasTotalAlongside, isTotal } from './metrics.ts';
import type { WorkingDay } from './working-day.ts';

interface StatProps {
  label: string;
  value: string;
  notes: string;
}

function Stat({ label, value, notes }: StatProps) {
  return (
    <div role="group" aria-label={label} className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value num">{value}</span>
      {notes ? <span className="stat-note">{notes}</span> : null}
    </div>
  );
}

function AgentShareStrip({ metric }: { metric: DashboardMetric }) {
  const { lowSample, partial } = metric.singleValue;
  const agents = agentTallyOf(metric)?.range;
  const notes = [lowSample ? 'low sample' : null, partial ? PARTIAL_LABEL : null].filter(Boolean).join(', ');
  return (
    <div className="strip">
      <Stat label="Agent PRs" value={(agents?.agent ?? 0).toLocaleString('en-US')} notes={notes} />
      <Stat label="Merged PRs judged" value={(agents?.judged ?? 0).toLocaleString('en-US')} notes={notes} />
      {agents?.unjudged ? (
        <Stat label="Not judged" value={agents.unjudged.toLocaleString('en-US')} notes="commit authors unknown" />
      ) : null}
    </div>
  );
}

function CommitShareStrip({ label, metric }: { label: string; metric: DashboardMetric }) {
  return (
    <div className="strip">
      <Stat label={label} value={metric.singleValue.detail ?? NO_VALUE} notes="" />
    </div>
  );
}

export function Strip({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  const view = drawnViewOf(metric);
  if (view?.kind === 'agentShare') return <AgentShareStrip metric={metric} />;
  if (view?.kind === 'commitShare') return <CommitShareStrip label={view.countLabel} metric={metric} />;
  if (isTotal(metric)) return null;
  const { n, values, lowSample, noCountedDays, partial } = metric.singleValue;
  const notesWith = (note: string | null = null): string =>
    [note, partial ? PARTIAL_LABEL : null].filter(Boolean).join(', ');
  return (
    <div className="strip">
      <Stat
        label="p90"
        value={formatValue(metric.unit, values['p90'], day)}
        notes={notesWith(lowSample ? 'low sample' : null)}
      />
      {hasTotalAlongside(metric) ? (
        <Stat label="Total" value={formatValue(metric.unit, values['total'], day)} notes={notesWith()} />
      ) : null}
      <Stat label="Merged PRs (n)" value={noCountedDays ? NO_VALUE : n.toLocaleString('en-US')} notes={notesWith()} />
    </div>
  );
}
