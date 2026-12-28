import type { RepositoryLocator } from '@fluxion/workspace';
import type { GitRepositoryFinder } from '#src/domain/git-history-source.ts';

export function gitRepositoriesOf(
  locator: Pick<RepositoryLocator, 'resolve'>,
  repositories: () => Promise<{ path: string; name: string }[]>,
): GitRepositoryFinder {
  return {
    find: async () => (await repositories()).map(({ path, name }) => ({ path: locator.resolve(path), name })),
  };
}
