import { brokenDownRepositoriesOf, type BrokenDownRepository } from '@fluxion/insight';
import {
  displayName,
  repositoryKey,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/source/pull-request-source.ts';
import type { ShownPullRequestMetric } from '#src/domain/metrics/definitions/types.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { Sample } from '#src/domain/metrics/pull-request-summary.ts';
import type { LocatedPullRequest } from '#src/domain/repositories/pooled-reads.ts';

export interface Attribution {
  repositories: readonly BrokenDownRepository[];
  currentRepositories: ReadonlyMap<PullRequestActivity, RepositoryRef>;
  measurement: Measurement;
}

export function brokenDownOf({ repositories }: { repositories: RepositoryRef[] }): BrokenDownRepository[] {
  return brokenDownRepositoriesOf(
    repositories.map((repository) => ({
      path: repositoryKey(repository),
      name: displayName(repository),
      host: repository.host,
    })),
  );
}

function repositoryPartsOf(
  { calculate, statistics }: ShownPullRequestMetric,
  pullRequests: PullRequestActivity[],
  { repositories, currentRepositories, measurement }: Attribution,
): number[] {
  return repositories.map(({ path }) => {
    const own = pullRequests.filter((pullRequest) => repositoryKey(currentRepositories.get(pullRequest)!) === path);
    return calculate(own, statistics[0]!, measurement) as number;
  });
}

export function currentRepositoriesOf(located: readonly LocatedPullRequest[]): Attribution['currentRepositories'] {
  return new Map(located.map(({ pullRequest, current }) => [pullRequest, current]));
}

export function attributionOf(
  repositories: Attribution['repositories'],
  located: readonly LocatedPullRequest[],
  measurement: Measurement,
): Attribution {
  return { repositories, currentRepositories: currentRepositoriesOf(located), measurement };
}

export function partsFieldOf(
  definition: ShownPullRequestMetric,
  { pullRequests, coverage }: Sample,
  attribution: Attribution | undefined,
): { parts?: number[] } {
  if (!attribution || coverage.noCountedDays) return {};
  return { parts: repositoryPartsOf(definition, pullRequests, attribution) };
}
