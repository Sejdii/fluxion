import type { Migration } from '../repositories/migration.js';
import type { ExportStore } from '../repositories/export-store.js';
import type { RepositoryFinder } from '../source/pull-request-source.js';
import type { RepositoryIdentifier } from '../source/repository-identifier.js';

export interface MigrationSources {
  readMigrations(path?: string): Promise<Migration[]>;
  exportStore(migrationPath?: string): ExportStore;
}

export function locatedRepositories(identifier: RepositoryIdentifier, paths: string[] | undefined): RepositoryFinder {
  return { find: () => identifier.identify(paths) };
}

export async function migrationPorts(
  { readMigrations, exportStore }: MigrationSources,
  migration: string | undefined,
): Promise<{ migrations: Migration[]; exports: ExportStore }> {
  return { migrations: await readMigrations(migration), exports: exportStore(migration) };
}
