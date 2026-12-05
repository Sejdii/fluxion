import type { Migration } from '@fluxion/core';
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
} from './fields.js';

interface Dates {
  from?: string;
  until: string;
}

function datesOf(item: Mapping, where: string): Dates {
  const until = dateOf(item, 'until', where);
  if (item['from'] === undefined) return { until };
  const from = dateOf(item, 'from', where);
  if (from > until) throw invalid(where, `"from" ${from} is after "until" ${until}`);
  return { from, until };
}

function checkChain(former: Dates[], currentFrom: string, where: string): void {
  const oldestFirst = [...former].sort((one, other) => one.until.localeCompare(other.until));
  if (oldestFirst[0]?.from !== undefined) throw invalid(where, 'the oldest former location cannot have "from"');
  oldestFirst.forEach(({ until }, index) => {
    const next = oldestFirst[index + 1];
    const nextFrom = next ? next.from : currentFrom;
    if (nextFrom === undefined)
      throw invalid(where, `the former location read until ${next?.until} needs its own "from"`);
    if (until >= nextFrom)
      throw invalid(
        where,
        `"until" ${until} must be earlier than ${nextFrom}, the "from" of the location that follows`,
      );
  });
}

function formerItems<T extends Dates>(
  entry: Mapping,
  currentFrom: string,
  where: string,
  itemOf: (value: unknown, where: string) => T,
): { former?: T[] } {
  if (entry['former'] === undefined) return {};
  const former = listOf(entry, 'former', where).map((value, index) => itemOf(value, `${where}, former ${index + 1}`));
  checkChain(former, currentFrom, where);
  return { former };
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
    return { repository: repositoryOf(entry, where), from, ...formerItems(entry, from, where, formerRepository) };
  return { host: hostOf(entry, where), from, ...formerItems(entry, from, where, formerHost) };
}

function targetName(migration: Migration): string {
  if ('host' in migration) return migration.host;
  const { host, owner, name } = migration.repository;
  return `${host}/${owner}/${name}`;
}

function checkNoDuplicates(migrations: Migration[], where: string): void {
  const names = migrations.map((migration) => targetName(migration).toLowerCase());
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  if (repeated !== undefined) throw invalid(where, `there is more than one entry for ${repeated}`);
}

export function parseMigrations(document: unknown, where: string): Migration[] {
  const root = mappingOf(document, where, ['migrations']);
  const migrations = listOf(root, 'migrations', where).map((value, index) =>
    entryOf(value, `${where}, migration ${index + 1}`),
  );
  checkNoDuplicates(migrations, where);
  return migrations;
}
