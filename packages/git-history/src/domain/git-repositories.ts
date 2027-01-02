import type { RepositoryLocator, RepositoryOption } from '@fluxion/workspace';
import type { GitRepositoryFinder } from '#src/domain/git-history-source.ts';

export function gitRepositoriesOf(
  locator: Pick<RepositoryLocator, 'resolve'>,
  repositories: () => Promise<RepositoryOption[]>,
): GitRepositoryFinder {
  return {
    find: async () => (await repositories()).map(({ path, ...named }) => ({ path: locator.resolve(path), ...named })),
  };
}
