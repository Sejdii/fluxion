import {
  checkMigrations,
  InvalidMigrationError,
  type MigrationBreach,
} from '#src/domain/repositories/check-migrations.ts';
import type { Migration, ReadDates } from '#src/domain/repositories/migration.ts';
import { type UsageError } from '@fluxion/insight';
import {
  dateOf,
  fileOf,
  filesOf,
  hostOf,
  invalid,
  listOf,
  mappingOf,
  nameOf,
  repositoryOf,
  type Mapping,
} from '#src/adapters/migration/fields.ts';

function datesOf(item: Mapping, where: string): ReadDates {
  const until = dateOf(item, 'until', where);
  if (item['from'] === undefined) return { until };
  return { from: dateOf(item, 'from', where), until };
}

function formerItems<T>(entry: Mapping, where: string, itemOf: (value: unknown, where: string) => T): { former?: T[] } {
  if (entry['former'] === undefined) return {};
  return {
    former: listOf(entry, 'former', where).map((value, index) => itemOf(value, `${where}, former ${index + 1}`)),
  };
}

function recordKeysOf(item: Mapping, where: string): { files?: Record<string, string>; notFound?: string[] } {
  return {
    ...(item['files'] === undefined ? {} : { files: filesOf(item['files'], `${where}, files`) }),
    ...(item['notFound'] === undefined
      ? {}
      : { notFound: listOf(item, 'notFound', where).map((name) => nameOf(name, `${where}, notFound`)) }),
  };
}

function formerHost(value: unknown, where: string) {
  const item = mappingOf(value, where, ['host', 'from', 'until', 'files', 'notFound']);
  return { host: hostOf(item, where), ...datesOf(item, where), ...recordKeysOf(item, where) };
}

function formerRepository(value: unknown, where: string) {
  const item = mappingOf(value, where, ['repository', 'from', 'until', 'file']);
  const file = item['file'] === undefined ? {} : { file: fileOf(item['file'], `${where}, file`) };
  return { repository: repositoryOf(item, where), ...datesOf(item, where), ...file };
}

function entryOf(value: unknown, where: string): Migration {
  const entry = mappingOf(value, where, ['host', 'repository', 'from', 'former']);
  if ((entry['host'] === undefined) === (entry['repository'] === undefined))
    throw invalid(where, 'give either "host" or "repository"');
  const from = dateOf(entry, 'from', where);
  if (entry['host'] === undefined)
    return { repository: repositoryOf(entry, where), from, ...formerItems(entry, where, formerRepository) };
  return { host: hostOf(entry, where), from, ...formerItems(entry, where, formerHost) };
}

function entryName(where: string, index: number): string {
  return `${where}, migration ${index + 1}`;
}

function problemOf(breach: Exclude<MigrationBreach, { rule: 'duplicate' }>): string {
  switch (breach.rule) {
    case 'fromAfterUntil':
      return `"from" ${breach.from} is after "until" ${breach.until}`;
    case 'oldestHasFrom':
      return 'the oldest former location cannot have "from"';
    case 'missingFrom':
      return `the former location read until ${breach.until} needs its own "from"`;
    case 'overlap':
      return `"until" ${breach.until} must be earlier than ${breach.nextFrom}, the "from" of the location that follows`;
  }
}

function brokenRule({ migration, breach }: InvalidMigrationError, where: string): UsageError {
  if (breach.rule === 'duplicate') return invalid(where, `there is more than one entry for ${breach.name}`);
  const entry = entryName(where, migration);
  const place = breach.rule === 'fromAfterUntil' ? `${entry}, former ${breach.former + 1}` : entry;
  return invalid(place, problemOf(breach));
}

function checked(migrations: Migration[], where: string): Migration[] {
  try {
    checkMigrations(migrations);
  } catch (error) {
    if (error instanceof InvalidMigrationError) throw brokenRule(error, where);
    throw error;
  }
  return migrations;
}

export function parseMigrations(document: unknown, where: string): Migration[] {
  const root = mappingOf(document, where, ['migrations']);
  const migrations = listOf(root, 'migrations', where).map((value, index) => entryOf(value, entryName(where, index)));
  return checked(migrations, where);
}
