import type { ChangeStatistic, DashboardMetric, DateRange } from '@fluxion/core';
import { changeViewOf, type ChangeContext } from './change.js';
import { ChangeBadge } from './ChangeBadge.js';
import { formatValue, NO_VALUE, PARTIAL_LABEL } from './format.js';
import { hasTotalAlongside, isTotal } from './metrics.js';

interface StatProps {
  label: string;
  value: string;
  statistic: ChangeStatistic;
  context: ChangeContext;
  note?: string | null;
}

function Stat({ label, value, statistic, context, note }: StatProps) {
  const notes = [note, context.metric.tiles.current.partial ? PARTIAL_LABEL : null].filter(Boolean).join(', ');
  const change = changeViewOf(statistic, context);
  return (
    <div role="group" aria-label={label} className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value num">{value}</span>
      <ChangeBadge change={change} className="stat-change" text={change.text} />
      {notes ? <span className="stat-note">{notes}</span> : null}
    </div>
  );
}

function DistributionStats({ context }: { context: ChangeContext }) {
  const { metric } = context;
  const { n, values, lowSample, noCountedDays } = metric.tiles.current;
  return (
    <>
      <Stat label="p90" value={formatValue(metric.unit, values['p90'])} statistic="p90" context={context} note={lowSample ? 'low sample' : null} />
      {hasTotalAlongside(metric) ? <Stat label="Total" value={formatValue(metric.unit, values['total'])} statistic="total" context={context} /> : null}
      <Stat label="Merged PRs (n)" value={noCountedDays ? NO_VALUE : n.toLocaleString('en-US')} statistic="n" context={context} />
    </>
  );
}

interface StripProps {
  metric: DashboardMetric;
  previousRange: DateRange;
  lowSampleThreshold: number;
}

export function Strip({ metric, previousRange, lowSampleThreshold }: StripProps) {
  if (isTotal(metric)) return null;
  return (
    <div className="strip">
      <DistributionStats context={{ metric, previousRange, lowSampleThreshold }} />
    </div>
  );
}
