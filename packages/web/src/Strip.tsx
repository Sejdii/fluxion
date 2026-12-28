import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { ProductWeb } from '@fluxion/insight/web';
import { formatValue, NO_VALUE } from '#src/format.ts';
import { hasTotalAlongside, isTotal } from '#src/metrics.ts';
import { viewDrawerOf } from '#src/view-drawer.ts';
import type { WorkingDay } from '#src/working-day.ts';

interface StatProps {
  label: string;
  value: string;
  notes: string;
}

export function Stat({ label, value, notes }: StatProps) {
  return (
    <div role="group" aria-label={label} className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value num">{value}</span>
      {notes ? <span className="stat-note">{notes}</span> : null}
    </div>
  );
}

export function Strip({ metric, day, product }: { metric: DashboardMetric; day: WorkingDay; product: ProductWeb }) {
  const view = viewDrawerOf(product, metric);
  if (view) return view.strip({ metric, day });
  if (isTotal(metric)) return null;
  const { n, values, lowSample, noCountedDays, partial } = metric.singleValue;
  const notesWith = (note: string | null = null): string =>
    [note, partial ? product.partialLabel : null].filter(Boolean).join(', ');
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
      <Stat
        label={product.countStat}
        value={noCountedDays ? NO_VALUE : n.toLocaleString('en-US')}
        notes={notesWith()}
      />
    </div>
  );
}
