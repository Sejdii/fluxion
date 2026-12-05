import type { DashboardMetric, DashboardRow } from '@fluxion/core';
import { formatValue, NO_VALUE, PARTIAL_LABEL } from './format.js';
import { hasTotalAlongside, isTotal, nameOf } from './metrics.js';

function periodOf(row: DashboardRow): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ` ${PARTIAL_LABEL}` : '';
  return `${row.period}${inProgress}${partial}`;
}

function countOf(row: DashboardRow): number | string {
  return row.noCountedDays ? NO_VALUE : row.n;
}

function TotalRow({ row }: { row: DashboardRow }) {
  return (
    <tr>
      <td>{periodOf(row)}</td>
      <td>{countOf(row)}</td>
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
      <td>{periodOf(row)}</td>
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
          <th>n</th>
          {total ? null : <th>Median</th>}
          {total ? null : <th>p90</th>}
          {withTotal ? <th>{nameOf(metric)}</th> : null}
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) =>
          total ? (
            <TotalRow key={row.period} row={row} />
          ) : (
            <DistributionRow key={row.period} row={row} unit={metric.unit} withTotal={withTotal} />
          ),
        )}
      </tbody>
    </table>
  );
}
