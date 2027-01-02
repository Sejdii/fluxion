import type { BrokenDownRepository, DateRange } from '@fluxion/insight';
import type { PooledCommit } from '#src/domain/git-metric-query.ts';
import { summarizeCommits, type PeriodMeasure } from '#src/domain/metrics/commit-summary.ts';
import type { CommitMeasurement } from '#src/domain/metrics/definitions/types.ts';
import { sizeOver, type PooledDelta } from '#src/domain/metrics/total-lines.ts';

export function brokenDownBy(
  { repositoryBreakdown }: { repositoryBreakdown?: true },
  repositories: readonly BrokenDownRepository[],
): readonly BrokenDownRepository[] | undefined {
  return repositoryBreakdown ? repositories : undefined;
}

export function breakdownFieldOf(repositories: readonly BrokenDownRepository[] | undefined) {
  return repositories ? { breakdown: { repositories: repositories.map(({ label }) => label) } } : {};
}

function entriesByRepository<Entry extends { repositoryPath: string }>(
  repositories: readonly BrokenDownRepository[] | undefined,
  entries: readonly Entry[],
): Entry[][] | undefined {
  return repositories?.map(({ path }) => entries.filter(({ repositoryPath }) => repositoryPath === path));
}

export function repositoryPartsOf(
  repositories: readonly BrokenDownRepository[] | undefined,
  commits: readonly PooledCommit[],
  measure: PeriodMeasure,
  measurement: CommitMeasurement,
): number[] | undefined {
  const values = entriesByRepository(repositories, commits)?.map(
    (own) => summarizeCommits(own, measure, measurement).value,
  );
  return values?.every((value) => value !== undefined) ? values : undefined;
}

export function repositorySizesOf(
  repositories: readonly BrokenDownRepository[] | undefined,
  deltas: readonly PooledDelta[],
  covers: DateRange,
): number[] | undefined {
  return entriesByRepository(repositories, deltas)?.map((own) => sizeOver(own, covers).value ?? 0);
}
