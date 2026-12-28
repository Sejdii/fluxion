import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { DataError } from '@fluxion/insight';
import type { ExportStore, RepositoryExport } from '#src/domain/repositories/export-store.ts';
import { exportOf, exportText } from '#src/adapters/migration/export-format.ts';
import { DEFAULT_MIGRATION_FILE } from '#src/adapters/migration/read-migrations.ts';
import { recordFile, recordNotFound } from '#src/adapters/migration/record-export.ts';
import { writeAtomically } from '@fluxion/workspace/adapters';

const EXPORT_FOLDER = 'exports';

function pathOf({ repository: { host, owner, name } }: RepositoryExport): string {
  return `${EXPORT_FOLDER}/${host}/${owner}/${name}.json`.toLowerCase();
}

async function textOf(file: string): Promise<string> {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    const missing = error instanceof Error && 'code' in error && error.code === 'ENOENT';
    throw new DataError(
      missing ? `Export ${file} was not found` : `Export ${file} cannot be read: ${(error as Error).message}`,
      { cause: error },
    );
  }
}

export function exportStore(directory: string, migrationPath?: string): ExportStore {
  const migrationFile = resolve(directory, migrationPath ?? DEFAULT_MIGRATION_FILE);
  const inFolder = (file: string): string => resolve(dirname(migrationFile), file);
  return {
    load: async (file) => exportOf(await textOf(inFolder(file)), inFolder(file)),
    save: async (exported) => {
      const file = pathOf(exported);
      await writeAtomically(inFolder(file), exportText(exported));
      return file;
    },
    recordFile: (slot, file) => recordFile(migrationFile, slot, file),
    recordNotFound: (slot) => recordNotFound(migrationFile, slot),
  };
}
