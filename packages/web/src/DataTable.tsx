import type { DashboardMetric, DashboardRow } from '@fluxion/core';
import { formatValue, isLinesUnit, NO_VALUE, partialLabelOf } from './format.js';
import { hasTotalAlongside, isTotal, nameOf } from './metrics.js';

function periodOf(row: DashboardRow, unit: string | undefined): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ` ${partialLabelOf(unit)}` : '';
  return `${row.period}${inProgress}${partial}`;
}

function countOf(row: DashboardRow): number | string {
  return row.noCountedDays ? NO_VALUE : row.n;
}

function TotalRow({ row, unit }: { row: DashboardRow; unit: string | undefined }) {
  return (
    <tr>
      <td>{periodOf(row, unit)}</td>
      <td>{countOf(row)}</td>
      {isLinesUnit(unit) ? <td>{formatValue(unit, row.values['total'])}</td> : null}
    </tr>
  );
}

function DistributionRow({
  row,
  unit,
  withTotal,
}: {
  row: DashboardRow;
  unit: string | undefined;
  withTotal: boolean;
}) {
  return (
    <tr>
      <td>{periodOf(row, unit)}</td>
      <td>{countOf(row)}</td>
      <td>{formatValue(unit, row.values['median'])}</td>
      <td>{formatValue(unit, row.values['p90'])}</td>
      {withTotal ? <td>{formatValue(unit, row.values['total'])}</td> : null}
    </tr>
  );
}

export function DataTable({ metric }: { metric: DashboardMetric }) {
  const total = isTotal(metric);
  const withTotal = !total && hasTotalAlongside(metric);
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>{isLinesUnit(metric.unit) ? 'Commits' : 'n'}</th>
          {total && isLinesUnit(metric.unit) ? <th>{nameOf(metric)}</th> : null}
          {total ? null : <th>Median</th>}
          {total ? null : <th>p90</th>}
          {withTotal ? <th>{nameOf(metric)}</th> : null}
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) =>
          total ? (
            <TotalRow key={row.period} row={row} unit={metric.unit} />
          ) : (
            <DistributionRow key={row.period} row={row} unit={metric.unit} withTotal={withTotal} />
          ),
        )}
      </tbody>
    </table>
  );
}
