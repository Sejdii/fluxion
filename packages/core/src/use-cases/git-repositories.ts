import type { RepositoryLocator } from '../repositories/repository-locator.js';
import type { GitHistorySource, GitRepositoryFinder } from '../source/git-history-source.js';

export function gitRepositoriesOf(
  locator: Pick<RepositoryLocator, 'resolve'>,
  repositories: () => Promise<{ path: string; name: string }[]>,
): GitRepositoryFinder {
  return {
    find: async () => (await repositories()).map(({ path, name }) => ({ path: locator.resolve(path), name })),
  };
}

export function gitProblemsIn(
  locator: Pick<RepositoryLocator, 'resolve'>,
  gitHistory: GitHistorySource,
): Pick<GitHistorySource, 'problemWith'> {
  return { problemWith: (path) => gitHistory.problemWith(locator.resolve(path)) };
}
