import type { CheckoutFolder, RepositoryLocator, RepositoryOption } from '#src/domain/repository-locator.ts';

export class InMemoryRepositoryLocator implements RepositoryLocator {
  constructor(
    private readonly folder: CheckoutFolder,
    private readonly options: (paths?: string[]) => RepositoryOption[],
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
    return Promise.resolve(this.options(paths));
  }
}
