import type { GroupMetric as DashboardMetric, GroupRow as DashboardRow } from '@fluxion/insight';
import type { ProductWeb } from '@fluxion/insight/web';
import { formatValue, NO_VALUE } from '#src/format.ts';
import { hasTotalAlongside, isTotal, nameOf } from '#src/metrics.ts';
import { wordingOf } from '#src/no-product.ts';
import { rowPartialLabel } from '#src/partial-label.ts';
import { viewDrawerOf } from '#src/view-drawer.ts';
import type { Breakdown } from '#src/repository-breakdown.tsx';
import type { WorkingDay } from '#src/working-day.ts';

function periodOf(row: DashboardRow, gapLabel: string): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ` ${rowPartialLabel(row, gapLabel)}` : '';
  return `${row.period}${inProgress}${partial}`;
}

function countOf(row: DashboardRow): number | string {
  return row.noCountedDays ? NO_VALUE : row.n;
}

interface Columns {
  unit: string | undefined;
  day: WorkingDay;
  product: ProductWeb;
  breakdown?: Breakdown | undefined;
}

function hasValueBesideCount(unit: string | undefined, { unitsBesideCount = [] }: ProductWeb): boolean {
  return unitsBesideCount.includes(unit ?? '');
}

function TotalRow({ row, unit, day, product, breakdown }: Columns & { row: DashboardRow }) {
  return (
    <tr>
      <td>{periodOf(row, product.partialLabel)}</td>
      <td>{countOf(row)}</td>
      {hasValueBesideCount(unit, product) ? <td>{formatValue(unit, row.values['total'], day)}</td> : null}
      {breakdown?.repositories.map(({ name }, at) => (
        <td key={name}>{formatValue(unit, row.parts?.[at], day)}</td>
      ))}
    </tr>
  );
}

function DistributionRow({ row, unit, withTotal, day, product }: Columns & { row: DashboardRow; withTotal: boolean }) {
  return (
    <tr>
      <td>{periodOf(row, product.partialLabel)}</td>
      <td>{countOf(row)}</td>
      <td>{formatValue(unit, row.values['median'], day)}</td>
      <td>{formatValue(unit, row.values['p90'], day)}</td>
      {withTotal ? <td>{formatValue(unit, row.values['total'], day)}</td> : null}
    </tr>
  );
}

interface TableProps {
  metric: DashboardMetric;
  day: WorkingDay;
  product: ProductWeb;
  breakdown?: Breakdown | undefined;
}

export function DataTable({ metric, day, product, breakdown }: TableProps) {
  const view = viewDrawerOf(product, metric);
  if (view) {
    const repositoryColumns = breakdown?.repositories.map(({ name }) => name);
    return view.table({ metric, day, periodOf: (row) => periodOf(row, product.partialLabel), repositoryColumns });
  }
  return <PeriodTable {...{ metric, day, product, breakdown }} />;
}

function PeriodHead({ metric, product, breakdown }: Omit<TableProps, 'day'>) {
  const total = isTotal(metric);
  return (
    <thead>
      <tr>
        <th>Period</th>
        <th>{wordingOf(product, metric.unit).countHeader}</th>
        {total && hasValueBesideCount(metric.unit, product) ? <th>{nameOf(metric)}</th> : null}
        {total ? null : <th>Median</th>}
        {total ? null : <th>p90</th>}
        {!total && hasTotalAlongside(metric) ? <th>{nameOf(metric)}</th> : null}
        {breakdown?.repositories.map(({ name }) => (
          <th key={name}>{name}</th>
        ))}
      </tr>
    </thead>
  );
}

function PeriodTable({ metric, day, product, breakdown }: TableProps) {
  const total = isTotal(metric);
  const withTotal = !total && hasTotalAlongside(metric);
  const columns = { unit: metric.unit, day, product, breakdown };
  return (
    <table className="data">
      <PeriodHead {...{ metric, product, breakdown }} />
      <tbody>
        {metric.rows.map((row) =>
          total ? (
            <TotalRow key={row.period} row={row} {...columns} />
          ) : (
            <DistributionRow key={row.period} row={row} withTotal={withTotal} {...columns} />
          ),
        )}
      </tbody>
    </table>
  );
}
