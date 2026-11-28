import type { ChangeStatistic, DashboardMetric, DateRange } from '@fluxion/core';
import { changeViewOf, type ChangeContext } from './change.js';
import { ChangeBadge } from './ChangeBadge.js';
import { formatValue, NO_VALUE, PARTIAL_LABEL } from './format.js';
import { hasTotalAlongside, isTotal } from './metrics.js';

interface TileProps {
  label: string;
  value: string;
  statistic: ChangeStatistic;
  context: ChangeContext;
  note?: string | null;
}

function Tile({ label, value, statistic, context, note }: TileProps) {
  const notes = [note, context.metric.tiles.current.partial ? PARTIAL_LABEL : null].filter(Boolean).join(', ');
  return (
    <div role="group" aria-label={label} className="tile">
      <div className="label">{label}</div>
      <div className="tile-value">{value}</div>
      <div className="tile-change">
        <ChangeBadge change={changeViewOf(statistic, context)} />
        {notes ? <span className="muted">{notes}</span> : null}
      </div>
    </div>
  );
}

function TotalTiles({ metric, context }: { metric: DashboardMetric; context: ChangeContext }) {
  const { values } = metric.tiles.current;
  return <Tile label="Total" value={formatValue(metric.unit, values['total'])} statistic="total" context={context} />;
}

function DistributionTiles({ metric, context }: { metric: DashboardMetric; context: ChangeContext }) {
  const { n, values, lowSample, noCountedDays } = metric.tiles.current;
  return (
    <>
      <Tile label="Median" value={formatValue(metric.unit, values['median'])} statistic="median" context={context} />
      <Tile label="p90" value={formatValue(metric.unit, values['p90'])} statistic="p90" context={context} note={lowSample ? 'low sample' : null} />
      {hasTotalAlongside(metric) ? <Tile label="Total" value={formatValue(metric.unit, values['total'])} statistic="total" context={context} /> : null}
      <Tile label="Merged PRs (n)" value={noCountedDays ? NO_VALUE : n.toLocaleString('en-US')} statistic="n" context={context} />
    </>
  );
}

interface TilesProps {
  metric: DashboardMetric;
  previousRange: DateRange;
  lowSampleThreshold: number;
}

export function Tiles({ metric, previousRange, lowSampleThreshold }: TilesProps) {
  const context = { metric, previousRange, lowSampleThreshold };
  return <div className="tiles">{isTotal(metric) ? <TotalTiles metric={metric} context={context} /> : <DistributionTiles metric={metric} context={context} />}</div>;
}
