import { isCollection, isMap, isScalar, stringify, type Node, type Pair, type YAMLMap, type YAMLSeq } from 'yaml';

const STEP = 2;

type Entry = Pair<unknown, unknown>;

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

function lineEnd(text: string, offset: number): number {
  const newline = text.indexOf('\n', offset);
  if (newline === -1) return text.length;
  return text[newline - 1] === '\r' ? newline - 1 : newline;
}

function insertLines(text: string, after: unknown, indent: number, lines: string[]): string {
  const at = lineEnd(text, endOf(after));
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const added = lines.map((line) => `${eol}${' '.repeat(indent)}${line}`).join('');
  return text.slice(0, at) + added + text.slice(at);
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
  if (!existing) return insertLines(text, map, keyColumn(text, map), [`${scalar(key)}: ${scalar(value)}`]);
  const [start, end] = existing.range!;
  return text.slice(0, start) + scalar(value) + text.slice(end);
}

export function addBlock(text: string, map: YAMLMap, key: string, lines: string[]): string {
  const column = keyColumn(text, map);
  return insertLines(text, map, column, [`${key}:`, ...lines.map((line) => `${' '.repeat(STEP)}${line}`)]);
}

export function appendItem(text: string, list: YAMLSeq, value: string): string {
  const start = (list.items[0] as Node).range![0];
  const line = text.slice(lineStart(text, start), start);
  return insertLines(text, list, line.indexOf('-'), [`- ${scalar(value)}`]);
}

export function removeLines(text: string, from: Node, to: Node): string {
  const end = text.indexOf('\n', to.range![1]);
  return text.slice(0, lineStart(text, from.range![0])) + (end === -1 ? '' : text.slice(end + 1));
}
