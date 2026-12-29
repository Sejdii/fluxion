import { columns, periodCell, rateCell, scheduleLine, valueCell, type Query } from '@fluxion/insight/cli';
import type { GitMetricResult } from '#src/domain/index.ts';
import { partLabel } from '#src/cli/part-label.ts';

const ONE_DECIMAL = 10;

export function hasLines({ rows }: GitMetricResult): boolean {
  return rows.some((row) => row.added !== undefined);
}

export function formatLinesTable(query: Query, result: GitMetricResult, variant?: string): string {
  const heading = `${partLabel(query, variant)} (${result.unit ?? 'lines'})`;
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
  return `${scheduleLine(result.workSchedule)}${columns(cells)}`;
}
