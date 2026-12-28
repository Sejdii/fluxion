import type { Migration } from '#src/domain/repositories/migration.ts';
import type { ExportStore } from '#src/domain/repositories/export-store.ts';
import type { RepositoryFinder } from '#src/domain/source/pull-request-source.ts';
import type { RepositoryIdentifier } from '#src/domain/source/repository-identifier.ts';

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
