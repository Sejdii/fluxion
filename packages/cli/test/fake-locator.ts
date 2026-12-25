import { folderPaths } from '@fluxion/adapters';
import { InMemoryRepositoryLocator, type Checkout, type RepositoryLocator } from '@fluxion/core';

export function locatorOf(directory: string, checkouts: (paths?: string[]) => Checkout[]): RepositoryLocator {
  return new InMemoryRepositoryLocator(folderPaths(directory), checkouts);
}
