import type { BrokenDownRepository } from '@fluxion/insight';
import type { PooledCommit } from '#src/domain/git-metric-query.ts';
import { summarizeCommits, type PeriodMeasure } from '#src/domain/metrics/commit-summary.ts';
import type { CommitMeasurement } from '#src/domain/metrics/definitions/types.ts';

export function repositoryPartsOf(
  repositories: readonly BrokenDownRepository[],
  commits: readonly PooledCommit[],
  measure: PeriodMeasure,
  measurement: CommitMeasurement,
): number[] | undefined {
  const values = repositories.map(({ path }) => {
    const own = commits.filter(({ repositoryPath }) => repositoryPath === path);
    return summarizeCommits(own, measure, measurement).value;
  });
  return values.every((value) => value !== undefined) ? values : undefined;
}
