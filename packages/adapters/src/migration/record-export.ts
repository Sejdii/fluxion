import { readFile, realpath } from 'node:fs/promises';
import { DataError, locationName, type ExportSlot, type Migration } from '@fluxion/core';
import { isMap, isScalar, isSeq, parse, parseDocument, type Document, type Node, type YAMLMap, type YAMLSeq } from 'yaml';
import { parseMigrations } from './parse-migrations.js';
import { writeAtomically } from './write-atomically.js';
import { addBlock, appendItem, pairOf, removeLines, scalar, setEntry } from './yaml-edits.js';

type Path = (string | number)[];

interface Place {
  text: string;
  document: Document;
  path: Path;
  item: YAMLMap;
}

type Edit = (place: Place) => string;

function sameText(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}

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
  const former = migrations[entry] ? formerNames(migrations[entry]).findIndex(({ name, until }) => sameText(name, wanted) && until === slot.until) : -1;
  if (former === -1) throw new DataError(`Migration file ${file} no longer declares ${locationName(slot.former)} until ${slot.until}`);
  const path = ['migrations', entry, 'former', former];
  return { text, document, path, item: document.getIn(path, true) as YAMLMap };
}

function rewritten(document: Document): string {
  return document.toString({ lineWidth: 0 });
}

function setFileEdit(key: string, file: string): Edit {
  return ({ text, document, path, item }) => {
    const files = item.get('files', true) as YAMLMap | undefined;
    if (item.flow || files?.flow) {
      document.setIn([...path, 'files', (files && pairOf(files, key)?.key) || key], file);
      return rewritten(document);
    }
    return files ? setEntry(text, files, key, file) : addBlock(text, item, 'files', [`${scalar(key)}: ${scalar(file)}`]);
  };
}

function indexIn(list: YAMLSeq, name: string): number {
  return list.items.findIndex((one) => isScalar(one) && sameText(String(one.value), name));
}

function removeNotFound(name: string): Edit {
  return ({ text, document, path, item }) => {
    const list = item.get('notFound', true) as YAMLSeq | undefined;
    const index = list ? indexIn(list, name) : -1;
    if (!list || index === -1) return text;
    const only = list.items.length === 1;
    if (item.flow || list.flow) {
      document.deleteIn(only ? [...path, 'notFound'] : [...path, 'notFound', index]);
      return rewritten(document);
    }
    const found = list.items[index] as Node;
    return removeLines(text, only ? (pairOf(item, 'notFound')!.key as Node) : found, found);
  };
}

function addNotFound(name: string): Edit {
  return ({ text, document, path, item }) => {
    const list = item.get('notFound', true);
    if (isSeq(list) && indexIn(list, name) !== -1) return text;
    if (item.flow || (isSeq(list) && list.flow)) {
      if (isSeq(list)) document.addIn([...path, 'notFound'], name);
      else document.setIn([...path, 'notFound'], document.createNode([name]));
      return rewritten(document);
    }
    return isSeq(list) ? appendItem(text, list, name) : addBlock(text, item, 'notFound', [`- ${scalar(name)}`]);
  };
}

function setRepositoryFile(file: string): Edit {
  return ({ text, document, path, item }) => {
    if (!item.flow && isMap(item)) return setEntry(text, item, 'file', file);
    document.setIn([...path, 'file'], file);
    return rewritten(document);
  };
}

async function apply(migrationFile: string, slot: ExportSlot, edits: Edit[]): Promise<void> {
  const target = await realpath(migrationFile);
  const original = await readFile(target, 'utf8');
  const text = edits.reduce((current, edit) => edit(placeOf(current, slot, migrationFile)), original);
  parseMigrations(parse(text), `Migration file ${migrationFile} as rewritten`);
  if (text !== original) await writeAtomically(target, text);
}

export function recordFile(migrationFile: string, slot: ExportSlot, file: string): Promise<void> {
  const key = `${slot.current.owner}/${slot.current.name}`;
  const edits = slot.scope === 'host' ? [removeNotFound(key), setFileEdit(key, file)] : [setRepositoryFile(file)];
  return apply(migrationFile, slot, edits);
}

export function recordNotFound(migrationFile: string, slot: ExportSlot): Promise<void> {
  return apply(migrationFile, slot, [addNotFound(`${slot.current.owner}/${slot.current.name}`)]);
}
