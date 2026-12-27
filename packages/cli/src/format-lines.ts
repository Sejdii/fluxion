import type { MetricOptions, MigrationFacts, PullRequestMetricResult } from '@fluxion/pull-requests';
import type { MetricResult, WorkSchedule } from '@fluxion/insight';

export type Query = MetricOptions & {
  metric: string;
  statistic: string;
  period: string;
};

function scheduleLine(schedule: WorkSchedule): string {
  return `working time: ${schedule.days.join(',')} ${schedule.start}-${schedule.end} ${schedule.timeZone}\n`;
}

function migrationLines({ repositories, treatedAsNew, notFound }: MigrationFacts): string {
  const applied = repositories.length > 0 ? [`migration applied: ${repositories.join(', ')}`] : [];
  const asNew =
    treatedAsNew.length > 0 ? [`treated as new (not found on any former host): ${treatedAsNew.join(', ')}`] : [];
  const missing = notFound.length > 0 ? [`former repositories not found: ${notFound.join(', ')}`] : [];
  return [...applied, ...asNew, ...missing].map((line) => `${line}\n`).join('');
}

type Headed = MetricResult & Pick<PullRequestMetricResult, 'migration'>;

export function headerLines({ workSchedule, migration }: Headed): string {
  return `${workSchedule ? scheduleLine(workSchedule) : ''}${migration ? migrationLines(migration) : ''}`;
}

export function columns(cells: string[][]): string {
  const widths = (cells[0] ?? []).map((_, column) => Math.max(...cells.map((row) => (row[column] ?? '').length)));
  return (
    cells
      .map((row) =>
        row
          .map((cell, column) => cell.padEnd(widths[column] ?? 0))
          .join('  ')
          .trimEnd(),
      )
      .join('\n') + '\n'
  );
}
