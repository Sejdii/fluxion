import type { DashboardMetric } from '@fluxion/core';
import { formatValue, NO_VALUE, PARTIAL_LABEL } from './format.js';
import { hasTotalAlongside, isTotal } from './metrics.js';

interface StatProps {
  label: string;
  value: string;
  partial: boolean;
  note?: string | null;
}

function Stat({ label, value, partial, note }: StatProps) {
  const notes = [note, partial ? PARTIAL_LABEL : null].filter(Boolean).join(', ');
  return (
    <div role="group" aria-label={label} className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value num">{value}</span>
      {notes ? <span className="stat-note">{notes}</span> : null}
    </div>
  );
}

export function Strip({ metric }: { metric: DashboardMetric }) {
  if (isTotal(metric)) return null;
  const { n, values, lowSample, noCountedDays, partial = false } = metric.summary;
  return (
    <div className="strip">
      <Stat label="p90" value={formatValue(metric.unit, values['p90'])} partial={partial} note={lowSample ? 'low sample' : null} />
      {hasTotalAlongside(metric) ? <Stat label="Total" value={formatValue(metric.unit, values['total'])} partial={partial} /> : null}
      <Stat label="Merged PRs (n)" value={noCountedDays ? NO_VALUE : n.toLocaleString('en-US')} partial={partial} />
    </div>
  );
}
