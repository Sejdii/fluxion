import { UsageError, type RepositoryFinder, type RepositoryLocator, type RepositoryOption } from '@fluxion/core';

export function locatedRepositories(locator: RepositoryLocator, paths: string[] | undefined): RepositoryFinder {
  return { find: () => locator.identify(paths) };
}

function checkRequested(locator: RepositoryLocator, paths: string[], trusted: string[]): void {
  const given = new Set(trusted.map((path) => locator.resolve(path)));
  const refused = paths.find((path) => !given.has(locator.resolve(path)) && !locator.isInside(path));
  if (refused !== undefined) throw new UsageError(`Repository "${refused}" is outside ${locator.directory}`);
}

export interface DashboardRepositories {
  options(): Promise<RepositoryOption[]>;
  optionsOf(paths: string[] | undefined): Promise<RepositoryOption[]>;
  requested(paths: string[] | undefined): RepositoryFinder;
}

export function dashboardRepositories(
  locator: RepositoryLocator,
  starting: string[] | undefined,
): DashboardRepositories {
  const optionsOf = async (paths: string[] | undefined) =>
    (await locator.locate(paths)).map(({ path, name, host }) => ({ path, name, ...(host ? { host } : {}) }));
  return {
    options: () => optionsOf(starting),
    optionsOf: (paths) => {
      checkRequested(locator, paths ?? [], starting ?? []);
      return optionsOf(paths ?? starting);
    },
    requested: (paths) => {
      checkRequested(locator, paths ?? [], starting ?? []);
      return locatedRepositories(locator, paths ?? starting);
    },
  };
}
