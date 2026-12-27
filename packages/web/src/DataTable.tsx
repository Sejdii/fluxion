import type { GroupMetric as DashboardMetric, GroupRow as DashboardRow } from '@fluxion/insight';
import { formatValue, isGitUnit, LINE_AND_RATE_UNITS, NO_VALUE, partialLabelOf } from './format.ts';
import { drawnViewOf } from './drawn-view.ts';
import { agentTallyOf, hasTotalAlongside, isTotal, nameOf } from './metrics.ts';
import type { WorkingDay } from './working-day.ts';

function periodOf(row: DashboardRow, unit: string | undefined): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ` ${partialLabelOf(unit)}` : '';
  return `${row.period}${inProgress}${partial}`;
}

function countOf(row: DashboardRow): number | string {
  return row.noCountedDays ? NO_VALUE : row.n;
}

function hasValueBesideCount(unit: string | undefined): boolean {
  return LINE_AND_RATE_UNITS.includes(unit ?? '');
}

function TotalRow({ row, unit, day }: { row: DashboardRow; unit: string | undefined; day: WorkingDay }) {
  return (
    <tr>
      <td>{periodOf(row, unit)}</td>
      <td>{countOf(row)}</td>
      {hasValueBesideCount(unit) ? <td>{formatValue(unit, row.values['total'], day)}</td> : null}
    </tr>
  );
}

function DistributionRow({
  row,
  unit,
  withTotal,
  day,
}: {
  row: DashboardRow;
  unit: string | undefined;
  withTotal: boolean;
  day: WorkingDay;
}) {
  return (
    <tr>
      <td>{periodOf(row, unit)}</td>
      <td>{countOf(row)}</td>
      <td>{formatValue(unit, row.values['median'], day)}</td>
      <td>{formatValue(unit, row.values['p90'], day)}</td>
      {withTotal ? <td>{formatValue(unit, row.values['total'], day)}</td> : null}
    </tr>
  );
}

interface CommitShareTableProps {
  metric: DashboardMetric;
  day: WorkingDay;
  countLabel: string;
}

function CommitShareTable({ metric, day, countLabel }: CommitShareTableProps) {
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Commits</th>
          <th>{nameOf(metric)}</th>
          <th>{countLabel}</th>
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row, metric.unit)}</td>
            <td>{row.n}</td>
            <td>{formatValue(metric.unit, row.values['share'], day)}</td>
            <td>{row.detail ?? NO_VALUE}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AgentShareTable({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  const tallies = agentTallyOf(metric)?.periods ?? {};
  const unjudged = metric.rows.some((row) => tallies[row.period]?.unjudged);
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Merged PRs judged</th>
          <th>Agent PRs</th>
          <th>{nameOf(metric)}</th>
          {unjudged ? <th>Not judged</th> : null}
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row, metric.unit)}</td>
            <td>{countOf(row)}</td>
            <td>{tallies[row.period]?.agent}</td>
            <td>{formatValue(metric.unit, row.values['share'], day)}</td>
            {unjudged ? <td>{tallies[row.period]?.unjudged}</td> : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DataTable({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  const view = drawnViewOf(metric);
  if (view?.kind === 'agentShare') return <AgentShareTable metric={metric} day={day} />;
  if (view?.kind === 'commitShare') {
    return <CommitShareTable metric={metric} day={day} countLabel={view.countLabel} />;
  }
  return <PeriodTable metric={metric} day={day} />;
}

function PeriodTable({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  const total = isTotal(metric);
  const withTotal = !total && hasTotalAlongside(metric);
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>{isGitUnit(metric.unit) ? 'Commits' : 'n'}</th>
          {total && hasValueBesideCount(metric.unit) ? <th>{nameOf(metric)}</th> : null}
          {total ? null : <th>Median</th>}
          {total ? null : <th>p90</th>}
          {withTotal ? <th>{nameOf(metric)}</th> : null}
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) =>
          total ? (
            <TotalRow key={row.period} row={row} unit={metric.unit} day={day} />
          ) : (
            <DistributionRow key={row.period} row={row} unit={metric.unit} withTotal={withTotal} day={day} />
          ),
        )}
      </tbody>
    </table>
  );
}
