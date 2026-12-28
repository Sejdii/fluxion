import { scheduleLine } from '@fluxion/insight/cli';
import type { MigrationFacts, PullRequestMetricResult } from '#src/domain/index.ts';

export function migrationLines(migration: MigrationFacts | undefined): string {
  if (!migration) return '';
  const { repositories, treatedAsNew, notFound } = migration;
  const applied = repositories.length > 0 ? [`migration applied: ${repositories.join(', ')}`] : [];
  const asNew =
    treatedAsNew.length > 0 ? [`treated as new (not found on any former host): ${treatedAsNew.join(', ')}`] : [];
  const missing = notFound.length > 0 ? [`former repositories not found: ${notFound.join(', ')}`] : [];
  return [...applied, ...asNew, ...missing].map((line) => `${line}\n`).join('');
}

export function headerLines({ workSchedule, migration }: PullRequestMetricResult): string {
  return `${scheduleLine(workSchedule)}${migrationLines(migration)}`;
}
