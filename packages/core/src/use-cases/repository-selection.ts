import type { RepositoryLocator } from '../repositories/repository-locator.js';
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
