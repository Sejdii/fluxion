import {
  columns,
  periodCell,
  rateCell,
  repositoryColumns,
  scheduleLine,
  valueCell,
  type Query,
} from '@fluxion/insight/cli';
import type { GitMetricResult, GitMetricRow } from '#src/domain/index.ts';
import { partLabel } from '#src/cli/part-label.ts';

const ONE_DECIMAL = 10;

export function hasLines({ rows }: GitMetricResult): boolean {
  return rows.some((row) => row.added !== undefined);
}

export function formatLinesTable(query: Query, result: GitMetricResult, variant?: string): string {
  const heading = `${partLabel(query, variant)} (${result.unit ?? 'lines'})`;
  const isRate = query.statistic === 'perDay';
  const cell = (row: GitMetricRow) => (isRate ? rateCell(row, ONE_DECIMAL) : valueCell(row));
  const partCell = (value: number) => cell({ period: '', n: 0, value });
  const repositories = result.breakdown?.repositories;
  const cells = [
    ['period', heading, ...(repositories ?? ['added', 'deleted']), 'n'],
    ...result.rows.map((row) => [
      periodCell(row),
      cell(row),
      ...(repositories ? repositoryColumns(result, row, partCell) : [String(row.added ?? 0), String(row.deleted ?? 0)]),
      String(row.n),
    ]),
  ];
  return `${scheduleLine(result.workSchedule)}${columns(cells)}`;
}
