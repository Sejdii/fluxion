import { isAbsolute, relative, resolve, sep } from 'node:path';
import type { LocatedRepository } from '@fluxion/adapters';
import { UsageError, displayName, type RepositoryFinder, type RepositoryOption } from '@fluxion/core';

export interface RepositoryLocator {
  directory: string;
  locate(paths?: string[]): Promise<LocatedRepository[]>;
}

export function locatedRepositories(locator: RepositoryLocator, paths: string[] | undefined): RepositoryFinder {
  return { find: async () => (await locator.locate(paths)).map((located) => located.repository) };
}

function isInside(directory: string, path: string): boolean {
  const fromDirectory = relative(directory, resolve(directory, path));
  const leaves = fromDirectory === '..' || fromDirectory.startsWith(`..${sep}`);
  return !leaves && !isAbsolute(fromDirectory);
}

function checkRequested(directory: string, paths: string[], trusted: string[]): void {
  const given = new Set(trusted.map((path) => resolve(directory, path)));
  const refused = paths.find((path) => !given.has(resolve(directory, path)) && !isInside(directory, path));
  if (refused !== undefined) throw new UsageError(`Repository "${refused}" is outside ${directory}`);
}

export interface DashboardRepositories {
  options(): Promise<RepositoryOption[]>;
  requested(paths: string[] | undefined): RepositoryFinder;
}

export function dashboardRepositories(
  locator: RepositoryLocator,
  starting: string[] | undefined,
): DashboardRepositories {
  return {
    options: async () =>
      (await locator.locate(starting)).map(({ path, repository }) => ({
        path,
        name: displayName(repository),
        host: repository.host,
      })),
    requested: (paths) => {
      checkRequested(locator.directory, paths ?? [], starting ?? []);
      return locatedRepositories(locator, paths ?? starting);
    },
  };
}
