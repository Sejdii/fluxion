import { UsageError } from '@fluxion/insight';
import type { RepositoryLocator, RepositoryOption } from './repository-locator.js';

export interface RepositorySelection {
  options(): Promise<RepositoryOption[]>;
  optionsOf(paths: string[] | undefined): Promise<RepositoryOption[]>;
  chosen(paths: string[] | undefined): string[] | undefined;
  check(paths: string[] | undefined): void;
}

function checkRequested(locator: RepositoryLocator, paths: string[], trusted: string[]): void {
  const given = new Set(trusted.map((path) => locator.resolve(path)));
  const refused = paths.find((path) => !given.has(locator.resolve(path)) && !locator.isInside(path));
  if (refused !== undefined) throw new UsageError(`Repository "${refused}" is outside ${locator.directory}`);
}

export function selectRepositories(locator: RepositoryLocator, starting: string[] | undefined): RepositorySelection {
  const check = (paths: string[] | undefined) => checkRequested(locator, paths ?? [], starting ?? []);
  return {
    check,
    options: () => locator.locate(starting),
    optionsOf: (paths) => {
      check(paths);
      return locator.locate(paths ?? starting);
    },
    chosen: (paths) => {
      check(paths);
      return paths ?? starting;
    },
  };
}
