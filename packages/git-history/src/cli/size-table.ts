import { columns, NO_VALUE, periodCell, scheduleLine, valueCell, type Query } from '@fluxion/insight/cli';
import type { GitMetricResult } from '#src/domain/index.ts';

export function hasChange({ rows }: GitMetricResult): boolean {
  return rows.some((row) => row.change !== undefined);
}

function changeCell(change: number | null | undefined): string {
  if (change === null || change === undefined) return NO_VALUE;
  return change > 0 ? `+${change}` : String(change);
}

export function formatSizeTable(query: Query, result: GitMetricResult): string {
  const cells = [
    ['period', `${query.metric} (${result.unit ?? 'lines'})`, 'change'],
    ...result.rows.map((row) => [periodCell(row), valueCell(row), changeCell(row.change)]),
  ];
  return `${scheduleLine(result.workSchedule)}${columns(cells)}`;
}
