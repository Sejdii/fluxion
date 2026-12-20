import type { DashboardMetric } from '@fluxion/core';
import { formatValue, NO_VALUE, PARTIAL_LABEL } from './format.js';
import { hasTotalAlongside, isShare, isTotal } from './metrics.js';
import type { WorkingDay } from './working-day.js';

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

export function Strip({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  if (isShare(metric)) {
    return (
      <div className="strip">
        <Stat label="Revert commits" value={metric.singleValue.detail ?? NO_VALUE} notes="" />
      </div>
    );
  }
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
