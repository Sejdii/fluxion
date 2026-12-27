import { isCollection, isMap, isScalar, stringify, type Node, type Pair, type YAMLMap, type YAMLSeq } from 'yaml';

const STEP = 2;

type Entry = Pair<unknown, unknown>;

interface Value {
  inline: string;
  lines: string[];
}

function endOf(node: unknown): number {
  if (isCollection(node) && !node.flow) {
    const last = node.items.at(-1);
    return endOf(isMap(node) ? ((last as Entry).value ?? (last as Entry).key) : last);
  }
  return (node as Node).range![1];
}

function lineStart(text: string, offset: number): number {
  return text.lastIndexOf('\n', offset) + 1;
}

function nextLine(text: string, offset: number): number {
  const newline = text.indexOf('\n', offset);
  return newline === -1 ? text.length : newline + 1;
}

function eolOf(text: string): string {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function spliced(text: string, start: number, end: number, added: string): string {
  return text.slice(0, start) + added + text.slice(end);
}

function insertLines(text: string, after: unknown, indent: number, lines: string[]): string {
  const end = endOf(after);
  const newline = text.indexOf('\n', text[end - 1] === '\n' ? end - 1 : end);
  const beforeEol = text[newline - 1] === '\r' ? newline - 1 : newline;
  const at = newline === -1 ? text.length : beforeEol;
  return spliced(text, at, at, lines.map((line) => `${eolOf(text)}${' '.repeat(indent)}${line}`).join(''));
}

function insertInFlow(text: string, collection: YAMLMap | YAMLSeq, added: string): string {
  const closing = collection.range![1] - 1;
  const at = text.slice(0, closing).trimEnd().length;
  const separator = collection.items.length === 0 ? '' : ', ';
  return spliced(text, at, at, `${separator}${added}`);
}

export function scalar(value: string): string {
  return stringify(value, { lineWidth: 0 }).trim();
}

function keyColumn(text: string, map: YAMLMap): number {
  const start = (map.items[0]!.key as Node).range![0];
  return start - lineStart(text, start);
}

export function pairOf(map: YAMLMap, key: string): Entry | undefined {
  return map.items.find((pair) => isScalar(pair.key) && String(pair.key.value).toLowerCase() === key.toLowerCase());
}

export function setEntry(text: string, map: YAMLMap, key: string, value: string): string {
  const existing = pairOf(map, key)?.value as Node | undefined;
  if (existing) {
    const [start, end] = existing.range!;
    const kept = text.slice(start, end).endsWith('\n') ? eolOf(text) : '';
    return spliced(text, start, end, `${scalar(value)}${kept}`);
  }
  const added = `${scalar(key)}: ${scalar(value)}`;
  return map.flow ? insertInFlow(text, map, added) : insertLines(text, map, keyColumn(text, map), [added]);
}

export function addPair(text: string, map: YAMLMap, key: string, { inline, lines }: Value): string {
  if (map.flow) return insertInFlow(text, map, `${key}: ${inline}`);
  return insertLines(text, map, keyColumn(text, map), [
    `${key}:`,
    ...lines.map((line) => `${' '.repeat(STEP)}${line}`),
  ]);
}

function dashBefore(text: string, item: Node): number {
  return text.lastIndexOf('-', item.range![0] - 1);
}

export function appendItem(text: string, list: YAMLSeq, value: string): string {
  if (list.flow) return insertInFlow(text, list, scalar(value));
  const dash = dashBefore(text, list.items[0] as Node);
  return insertLines(text, list, dash - lineStart(text, dash), [`- ${scalar(value)}`]);
}

function removeFromFlow(text: string, list: YAMLSeq, index: number): string {
  const [start, end] = (list.items[index] as Node).range!;
  const next = list.items[index + 1] as Node | undefined;
  if (next) return spliced(text, start, next.range![0], '');
  const previous = list.items[index - 1] as Node | undefined;
  return spliced(text, previous ? previous.range![1] : start, end, '');
}

function removeLinesOf(text: string, item: Node): string {
  return spliced(text, lineStart(text, dashBefore(text, item)), nextLine(text, item.range![1]), '');
}

export function removeItem(text: string, key: Node, list: YAMLSeq, index: number): string {
  if (list.flow) return removeFromFlow(text, list, index);
  const item = list.items[index] as Node;
  if (list.items.length > 1) return removeLinesOf(text, item);
  const keyLine = lineStart(text, key.range![0]);
  const without = removeLinesOf(text, item);
  const colon = without.indexOf(':', key.range![1]) + 1;
  if (text.slice(keyLine, key.range![0]).trim() !== '') return spliced(without, colon, colon, ' []');
  return spliced(without, keyLine, nextLine(without, keyLine), '');
}
