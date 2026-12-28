import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { UsageError } from '@fluxion/insight';
import type { Migration } from '#src/domain/repositories/migration.ts';
import { parse } from 'yaml';
import { parseMigrations } from '#src/adapters/migration/parse-migrations.ts';

export const DEFAULT_MIGRATION_FILE = 'migration.yaml';

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

async function textOf(file: string, optional: boolean): Promise<string | null> {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (!isMissingFile(error))
      throw new UsageError(`Cannot read migration file ${file}: ${(error as Error).message}`, { cause: error });
    if (optional) return null;
    throw new UsageError(`Migration file ${file} was not found`, { cause: error });
  }
}

function yamlOf(text: string, file: string): unknown {
  try {
    return parse(text);
  } catch (error) {
    throw new UsageError(`Migration file ${file} is not valid YAML: ${(error as Error).message}`, { cause: error });
  }
}

export async function readMigrations(directory: string, path?: string): Promise<Migration[]> {
  const file = resolve(directory, path ?? DEFAULT_MIGRATION_FILE);
  const text = await textOf(file, path === undefined);
  return text === null ? [] : parseMigrations(yamlOf(text, file), `Migration file ${file}`);
}
