import type { MetricResult, MetricRow } from '@fluxion/core';
import { columns, headerLines, type Query } from './format-lines.js';

const NO_VALUE = '-';

function valueCell(row: MetricRow): string {
  if (row.value === null) return NO_VALUE;
  return row.lowSample ? `${row.value} (low n)` : String(row.value);
}

function periodCell(row: MetricRow): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ' partial (migration)' : '';
  return `${row.period}${inProgress}${partial}`;
}

function countCell(row: MetricRow): string {
  return row.noCountedDays ? NO_VALUE : String(row.n);
}

export function formatTable(metric: string, result: MetricResult): string {
  const heading = result.unit ? `${metric} (${result.unit})` : metric;
  const cells = [['period', heading, 'n'], ...result.rows.map((r) => [periodCell(r), valueCell(r), countCell(r)])];
  return `${headerLines(result)}${columns(cells)}`;
}

export function hasLines({ rows }: MetricResult): boolean {
  return rows.some((row) => row.added !== undefined);
}

const ONE_DECIMAL = 10;

function linesValueCell(query: Query, row: MetricRow): string {
  if (row.value === null) return NO_VALUE;
  return query.statistic === 'perDay' ? String(Math.round(row.value * ONE_DECIMAL) / ONE_DECIMAL) : String(row.value);
}

export function noRateNote({ rows }: MetricResult): string | null {
  const missing = rows.filter((row) => row.noCountedDays);
  if (missing.length === 0) return null;
  if (rows.length === 1) return 'no working days in this range, so there is no daily rate';
  return 'periods marked - have no working days, so they have no daily rate';
}

export function formatLinesTable(query: Query, result: MetricResult): string {
  const name = query.part === undefined || query.part === 'changed' ? query.metric : `${query.metric}[${query.part}]`;
  const heading = `${name} (${result.unit ?? 'lines'})`;
  const cells = [
    ['period', heading, 'added', 'deleted', 'n'],
    ...result.rows.map((row) => [
      periodCell(row),
      linesValueCell(query, row),
      String(row.added ?? 0),
      String(row.deleted ?? 0),
      String(row.n),
    ]),
  ];
  return `${headerLines(result)}${columns(cells)}`;
}
