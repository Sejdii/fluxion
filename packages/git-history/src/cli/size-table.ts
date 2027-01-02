import {
  columns,
  NO_VALUE,
  periodCell,
  repositoryColumns,
  scheduleLine,
  valueCell,
  type Query,
} from '@fluxion/insight/cli';
import type { GitMetricResult } from '#src/domain/index.ts';

function changeCell(change: number | undefined): string {
  if (change === undefined) return NO_VALUE;
  return change > 0 ? `+${change}` : String(change);
}

export function formatSizeTable(query: Query, result: GitMetricResult): string {
  const repositories = result.breakdown?.repositories;
  const cells = [
    ['period', `${query.metric} (${result.unit ?? 'lines'})`, ...(repositories ? [...repositories, 'n'] : ['change'])],
    ...result.rows.map((row) => [
      periodCell(row),
      valueCell(row),
      ...(repositories ? [...repositoryColumns(result, row), String(row.n)] : [changeCell(row.change)]),
    ]),
  ];
  return `${scheduleLine(result.workSchedule)}${columns(cells)}`;
}
