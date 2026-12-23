import type { DashboardMetric, DashboardRow } from '@fluxion/core';
import { formatValue, isGitUnit, NO_VALUE, partialLabelOf } from './format.js';
import { hasTotalAlongside, commitShareCountLabelOf, isAgentShare, isTotal, nameOf } from './metrics.js';
import type { WorkingDay } from './working-day.js';

function periodOf(row: DashboardRow, unit: string | undefined): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ` ${partialLabelOf(unit)}` : '';
  return `${row.period}${inProgress}${partial}`;
}

function countOf(row: DashboardRow): number | string {
  return row.noCountedDays ? NO_VALUE : row.n;
}

function hasValueBesideCount(unit: string | undefined): boolean {
  return isGitUnit(unit) && unit !== 'commits';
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

interface ShareTableProps {
  metric: DashboardMetric;
  day: WorkingDay;
  countLabel: string;
}

function ShareTable({ metric, day, countLabel }: ShareTableProps) {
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

function AgentTable({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  const unjudged = metric.rows.some((row) => row.agents?.unjudged);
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
            <td>{row.agents?.agent}</td>
            <td>{formatValue(metric.unit, row.values['share'], day)}</td>
            {unjudged ? <td>{row.agents?.unjudged}</td> : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DataTable({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  if (isAgentShare(metric)) return <AgentTable metric={metric} day={day} />;
  const countLabel = commitShareCountLabelOf(metric);
  if (countLabel) return <ShareTable metric={metric} day={day} countLabel={countLabel} />;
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
