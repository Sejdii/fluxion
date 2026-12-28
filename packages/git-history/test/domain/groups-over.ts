import { createDashboardUseCases, type Repository } from '@fluxion/insight';
import { createGitHistoryGroup, type InMemoryGitHistorySource } from '#src/domain/index.ts';
import { ports } from '#test/domain/git-read.ts';

export function gitGroup(gitHistory: InMemoryGitHistorySource) {
  const defaults = ports();
  return createGitHistoryGroup({
    ...defaults,
    gitHistory,
    repositories: Object.assign(defaults.repositories, { resolve: (path: string) => path }),
  });
}

export function groupAvailability(repositories: Repository[], gitHistory: InMemoryGitHistorySource) {
  const located = () => Promise.resolve(repositories);
  const defaults = ports();
  const dashboard = createDashboardUseCases({
    ...defaults,
    groups: [gitGroup(gitHistory)],
    repositories: { options: located, optionsOf: located },
  });
  return dashboard.groups({ refresh: false });
}
