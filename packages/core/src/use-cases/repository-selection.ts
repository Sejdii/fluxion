import { UsageError } from '../errors.js';
import type { RepositoryLocator, RepositoryOption } from '../repositories/repository-locator.js';
import type { Migration } from '../repositories/migration.js';
import type { ExportStore } from '../repositories/export-store.js';
import type { RepositoryFinder } from '../source/pull-request-source.js';

export interface MigrationSources {
  readMigrations(path?: string): Promise<Migration[]>;
  exportStore(migrationPath?: string): ExportStore;
}

export function locatedRepositories(
  locator: Pick<RepositoryLocator, 'identify'>,
  paths: string[] | undefined,
): RepositoryFinder {
  return { find: () => locator.identify(paths) };
}

export async function migrationPorts(
  { readMigrations, exportStore }: MigrationSources,
  migration: string | undefined,
): Promise<{ migrations: Migration[]; exports: ExportStore }> {
  return { migrations: await readMigrations(migration), exports: exportStore(migration) };
}

export interface RepositorySelection {
  options(): Promise<RepositoryOption[]>;
  optionsOf(paths: string[] | undefined): Promise<RepositoryOption[]>;
  requested(paths: string[] | undefined): RepositoryFinder;
}

function checkRequested(locator: RepositoryLocator, paths: string[], trusted: string[]): void {
  const given = new Set(trusted.map((path) => locator.resolve(path)));
  const refused = paths.find((path) => !given.has(locator.resolve(path)) && !locator.isInside(path));
  if (refused !== undefined) throw new UsageError(`Repository "${refused}" is outside ${locator.directory}`);
}

export function selectRepositories(locator: RepositoryLocator, starting: string[] | undefined): RepositorySelection {
  return {
    options: () => locator.locate(starting),
    optionsOf: (paths) => {
      checkRequested(locator, paths ?? [], starting ?? []);
      return locator.locate(paths ?? starting);
    },
    requested: (paths) => {
      checkRequested(locator, paths ?? [], starting ?? []);
      return locatedRepositories(locator, paths ?? starting);
    },
  };
}
