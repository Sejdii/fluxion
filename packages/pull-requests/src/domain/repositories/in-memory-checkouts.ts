import { InMemoryRepositoryLocator, type CheckoutFolder } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '../source/repository-identifier.js';
import { displayName, type RepositoryRef } from '../source/pull-request-source.js';

export interface Checkout {
  path: string;
  repository: RepositoryRef;
}

export class InMemoryCheckouts extends InMemoryRepositoryLocator implements RepositoryIdentifier {
  constructor(
    folder: CheckoutFolder,
    private readonly checkouts: (paths?: string[]) => Checkout[],
  ) {
    super(folder, (paths) =>
      checkouts(paths).map(({ path, repository }) => ({ path, name: displayName(repository), host: repository.host })),
    );
  }

  identify(paths?: string[]): Promise<RepositoryRef[]> {
    return Promise.resolve(this.checkouts(paths).map(({ repository }) => repository));
  }
}
