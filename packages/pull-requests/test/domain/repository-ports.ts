import { InMemoryPublicHolidays } from '@fluxion/insight';
import { InMemoryRepositoryFinder, type InMemoryPullRequestSource, type RepositoryRef } from '#src/domain/index.ts';

export function portsOver(pullRequests: InMemoryPullRequestSource, repository: RepositoryRef) {
  const publicHolidays = new InMemoryPublicHolidays();
  return { pullRequests, publicHolidays, repositories: new InMemoryRepositoryFinder(repository) };
}
