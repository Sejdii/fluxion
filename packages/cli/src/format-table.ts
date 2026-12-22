import type { MetricResult, MetricRow } from '@fluxion/core';
import { columns, headerLines, type Query } from './format-lines.js';

const NO_VALUE = '-';

function valueCell(row: MetricRow, format: (value: number) => string = String): string {
  if (row.value === null) return NO_VALUE;
  return row.lowSample ? `${format(row.value)} (low n)` : format(row.value);
}

function percentOf(value: number): string {
  return `${value.toFixed(1)}%`;
}

const ONE_DECIMAL = 10;
const TWO_DECIMALS = 100;

function rateCell(row: MetricRow, scale: number): string {
  return row.value === null ? NO_VALUE : String(Math.round(row.value * scale) / scale);
}

function periodCell(row: MetricRow): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ' partial (migration)' : '';
  return `${row.period}${inProgress}${partial}`;
}

function countCell(row: MetricRow): string {
  return row.noCountedDays ? NO_VALUE : String(row.n);
}

function agentColumns({ rows }: MetricResult): { heading: string[]; cellsOf(row: MetricRow): string[] } {
  if (!rows.some((row) => row.agents)) return { heading: [], cellsOf: () => [] };
  const unjudged = rows.some((row) => row.agents?.unjudged);
  return {
    heading: ['agent PRs', ...(unjudged ? ['not judged'] : [])],
    cellsOf: ({ agents }) => [String(agents?.agent), ...(unjudged ? [String(agents?.unjudged)] : [])],
  };
}

export function formatTable(query: Query, result: MetricResult): string {
  const heading = result.unit ? `${query.metric} (${result.unit})` : query.metric;
  const cell = (row: MetricRow) => {
    if (query.statistic === 'perDay') return rateCell(row, TWO_DECIMALS);
    return query.statistic === 'share' ? valueCell(row, percentOf) : valueCell(row);
  };
  const agents = agentColumns(result);
  const cells = [
    ['period', heading, 'n', ...agents.heading],
    ...result.rows.map((r) => [periodCell(r), cell(r), countCell(r), ...agents.cellsOf(r)]),
  ];
  return `${headerLines(result)}${columns(cells)}`;
}

export function hasLines({ rows }: MetricResult): boolean {
  return rows.some((row) => row.added !== undefined);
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
      query.statistic === 'perDay' ? rateCell(row, ONE_DECIMAL) : valueCell(row),
      String(row.added ?? 0),
      String(row.deleted ?? 0),
      String(row.n),
    ]),
  ];
  return `${headerLines(result)}${columns(cells)}`;
}
