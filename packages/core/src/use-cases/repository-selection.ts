import { UsageError } from '@fluxion/insight';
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
    requested: (paths) => {
      check(paths);
      return locatedRepositories(locator, paths ?? starting);
    },
  };
}
