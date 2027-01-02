import type { BrokenDownRepository } from '@fluxion/insight';
import { repositoryKey, type PullRequestActivity, type RepositoryRef } from '#src/domain/source/pull-request-source.ts';
import type { ShownPullRequestMetric } from '#src/domain/metrics/definitions/types.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';

export interface Attribution {
  repositories: readonly BrokenDownRepository[];
  currentRepositories: ReadonlyMap<PullRequestActivity, RepositoryRef>;
  measurement: Measurement;
}

export function repositoryPartsOf(
  { calculate, statistics }: ShownPullRequestMetric,
  pullRequests: PullRequestActivity[],
  { repositories, currentRepositories, measurement }: Attribution,
): number[] {
  return repositories.map(({ path }) => {
    const own = pullRequests.filter((pullRequest) => repositoryKey(currentRepositories.get(pullRequest)!) === path);
    return calculate(own, statistics[0]!, measurement) as number;
  });
}
