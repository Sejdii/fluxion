import type { RepositoryLocator } from '../repositories/repository-locator.js';
import type { GitRepositoryFinder } from '../source/git-history-source.js';

export function gitRepositoriesOf(
  locator: Pick<RepositoryLocator, 'resolve'>,
  repositories: () => Promise<{ path: string; name: string }[]>,
): GitRepositoryFinder {
  return {
    find: async () => (await repositories()).map(({ path, name }) => ({ path: locator.resolve(path), name })),
  };
}
