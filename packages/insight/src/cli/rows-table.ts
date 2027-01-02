import type { MetricResult, MetricRow } from '#src/domain/index.ts';
import { columns } from '#src/cli/columns.ts';
import type { Query } from '#src/cli/query.ts';
import { scheduleLine } from '#src/cli/work-schedule-flags.ts';

export const NO_VALUE = '-';
const TWO_DECIMALS = 100;

export function valueCell(row: MetricRow, format: (value: number) => string = String): string {
  if (row.value === undefined) return NO_VALUE;
  return row.lowSample ? `${format(row.value)} (low n)` : format(row.value);
}

function percentOf(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function rateCell(row: MetricRow, scale: number): string {
  return row.value === undefined ? NO_VALUE : String(Math.round(row.value * scale) / scale);
}

export function periodCell(row: MetricRow): string {
  return `${row.period}${row.inProgress ? ' (in progress)' : ''}`;
}

function countCell(row: MetricRow): string {
  return row.noCountedDays ? NO_VALUE : String(row.n);
}

export function repositoryColumns(
  { breakdown }: Pick<MetricResult, 'breakdown'>,
  { parts }: MetricRow,
  format: (value: number) => string = String,
): string[] {
  return (breakdown?.repositories ?? []).map((_, index) => {
    const part = parts?.[index];
    return part === undefined ? NO_VALUE : format(part);
  });
}

export interface TableAdditions<R extends MetricRow> {
  header?: string;
  periodNote?(row: R): string;
  heading?: string[];
  cellsOf?(row: R): string[];
}

export function formatRowsTable<R extends MetricRow>(
  query: Query,
  result: Omit<MetricResult, 'rows'> & { rows: R[] },
  { header = '', periodNote = () => '', heading = [], cellsOf = () => [] }: TableAdditions<R> = {},
): string {
  const title = result.unit ? `${query.metric} (${result.unit})` : query.metric;
  const cell = (row: MetricRow) => {
    if (query.statistic === 'perDay') return rateCell(row, TWO_DECIMALS);
    return query.statistic === 'share' ? valueCell(row, percentOf) : valueCell(row);
  };
  const partCell = (value: number) => cell({ period: '', n: 0, value });
  const cells = [
    ['period', title, ...(result.breakdown?.repositories ?? []), 'n', ...heading],
    ...result.rows.map((row) => [
      `${periodCell(row)}${periodNote(row)}`,
      cell(row),
      ...repositoryColumns(result, row, partCell),
      countCell(row),
      ...cellsOf(row),
    ]),
  ];
  return `${scheduleLine(result.workSchedule)}${header}${columns(cells)}`;
}
