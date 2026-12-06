import { displayName, type RepositoryRef } from '@fluxion/core';
import type { RepositoryLocator } from '../src/repository-selection.js';

interface Checkout {
  path: string;
  repository: RepositoryRef;
}

export function locatorOf(directory: string, checkouts: (paths?: string[]) => Checkout[]): RepositoryLocator {
  return {
    directory,
    locate: (paths) =>
      Promise.resolve(
        checkouts(paths).map(({ path, repository }) => ({
          path,
          name: displayName(repository),
          host: repository.host,
        })),
      ),
    identify: (paths) => Promise.resolve(checkouts(paths).map(({ repository }) => repository)),
  };
}
