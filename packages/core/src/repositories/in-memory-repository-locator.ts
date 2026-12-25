import { displayName, type RepositoryRef } from '../source/pull-request-source.js';
import type { RepositoryLocator, RepositoryOption } from './repository-locator.js';

export interface Checkout {
  path: string;
  repository: RepositoryRef;
}

export type CheckoutFolder = Pick<RepositoryLocator, 'directory' | 'resolve' | 'isInside'>;

export class InMemoryRepositoryLocator implements RepositoryLocator {
  constructor(
    private readonly folder: CheckoutFolder,
    private readonly checkouts: (paths?: string[]) => Checkout[],
  ) {}

  get directory(): string {
    return this.folder.directory;
  }

  resolve(path: string): string {
    return this.folder.resolve(path);
  }

  isInside(path: string): boolean {
    return this.folder.isInside(path);
  }

  locate(paths?: string[]): Promise<RepositoryOption[]> {
    return Promise.resolve(
      this.checkouts(paths).map(({ path, repository }) => ({
        path,
        name: displayName(repository),
        host: repository.host,
      })),
    );
  }

  identify(paths?: string[]): Promise<RepositoryRef[]> {
    return Promise.resolve(this.checkouts(paths).map(({ repository }) => repository));
  }
}
