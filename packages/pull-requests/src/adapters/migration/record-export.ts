import { readFile, realpath } from 'node:fs/promises';
import { DataError } from '@fluxion/insight';
import { displayName } from '#src/domain/source/pull-request-source.ts';
import { locationName, sameText } from '#src/domain/repositories/location.ts';
import type { ExportSlot } from '#src/domain/repositories/export-store.ts';
import type { Migration } from '#src/domain/repositories/migration.ts';
import { isMap, isScalar, parse, parseDocument, type Node, type YAMLMap, type YAMLSeq } from 'yaml';
import { parseMigrations } from '#src/adapters/migration/parse-migrations.ts';
import { writeAtomically } from '@fluxion/workspace/adapters';
import { addPair, appendItem, pairOf, removeItem, scalar, setEntry } from '#src/adapters/migration/yaml-edits.ts';

interface Place {
  text: string;
  item: YAMLMap;
}

type Edit = (place: Place) => string;

function isEntryOf(migration: Migration, { scope, current }: ExportSlot): boolean {
  if (scope === 'host') return 'host' in migration && sameText(migration.host, current.host);
  return 'repository' in migration && sameText(locationName(migration.repository), locationName(current));
}

function formerNames(migration: Migration): { name: string; until: string }[] {
  if ('host' in migration) return (migration.former ?? []).map(({ host, until }) => ({ name: host, until }));
  return (migration.former ?? []).map(({ repository, until }) => ({ name: locationName(repository), until }));
}

function placeOf(text: string, slot: ExportSlot, file: string): Place {
  const document = parseDocument(text);
  const migrations = parseMigrations(document.toJS(), `Migration file ${file}`);
  const entry = migrations.findIndex((migration) => isEntryOf(migration, slot));
  const wanted = slot.scope === 'host' ? slot.former.host : locationName(slot.former);
  const former = migrations[entry]
    ? formerNames(migrations[entry]).findIndex(({ name, until }) => sameText(name, wanted) && until === slot.until)
    : -1;
  if (former === -1)
    throw new DataError(`Migration file ${file} no longer declares ${locationName(slot.former)} until ${slot.until}`);
  const item = document.getIn(['migrations', entry, 'former', former], true);
  if (!isMap(item))
    throw new DataError(`Migration file ${file} declares ${locationName(slot.former)} through an alias`);
  return { text, item };
}

function setFileEdit(key: string, file: string): Edit {
  return ({ text, item }) => {
    const files = item.get('files', true) as YAMLMap | undefined;
    if (files) return setEntry(text, files, key, file);
    return addPair(text, item, 'files', {
      inline: `{ ${scalar(key)}: ${scalar(file)} }`,
      lines: [`${scalar(key)}: ${scalar(file)}`],
    });
  };
}

function indexIn(list: YAMLSeq, name: string): number {
  return list.items.findIndex((one) => isScalar(one) && sameText(String(one.value), name));
}

function removeNotFound(name: string): Edit {
  return ({ text, item }) => {
    const list = item.get('notFound', true) as YAMLSeq | undefined;
    const index = list ? indexIn(list, name) : -1;
    if (!list || index === -1) return text;
    return removeItem(text, pairOf(item, 'notFound')!.key as Node, list, index);
  };
}

function addNotFound(name: string): Edit {
  return ({ text, item }) => {
    const list = item.get('notFound', true) as YAMLSeq | undefined;
    if (!list) return addPair(text, item, 'notFound', { inline: `[ ${scalar(name)} ]`, lines: [`- ${scalar(name)}`] });
    return indexIn(list, name) === -1 ? appendItem(text, list, name) : text;
  };
}

function setRepositoryFile(file: string): Edit {
  return ({ text, item }) => setEntry(text, item, 'file', file);
}

function edited(original: string, slot: ExportSlot, edits: Edit[], migrationFile: string): string {
  try {
    const text = edits.reduce((current, edit) => edit(placeOf(current, slot, migrationFile)), original);
    parseMigrations(parse(text), `Migration file ${migrationFile} as rewritten`);
    return text;
  } catch (error) {
    throw new DataError(`Cannot record the export in ${migrationFile}, add it by hand: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

async function apply(migrationFile: string, slot: ExportSlot, edits: Edit[]): Promise<void> {
  const target = await realpath(migrationFile);
  const original = await readFile(target, 'utf8');
  const text = edited(original, slot, edits, migrationFile);
  if (text !== original) await writeAtomically(target, text);
}

export function recordFile(migrationFile: string, slot: ExportSlot, file: string): Promise<void> {
  const key = displayName(slot.current);
  const edits = slot.scope === 'host' ? [removeNotFound(key), setFileEdit(key, file)] : [setRepositoryFile(file)];
  return apply(migrationFile, slot, edits);
}

export function recordNotFound(migrationFile: string, slot: ExportSlot): Promise<void> {
  return apply(migrationFile, slot, [addNotFound(displayName(slot.current))]);
}
