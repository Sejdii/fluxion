import type { GitDashboardMetric, GitDashboardRow } from '@fluxion/core';

export type UndatedRow = Omit<GitDashboardRow, 'since' | 'until'>;

export type MetricOverrides = Partial<Omit<GitDashboardMetric, 'rows'>> & { rows?: UndatedRow[] };

export function dated(rows: UndatedRow[]): GitDashboardRow[] {
  return rows.map((row) => ({ since: `${row.period}-01`, until: `${row.period}-28`, ...row }));
}
