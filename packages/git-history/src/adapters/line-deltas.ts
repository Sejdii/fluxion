import type { LineDelta } from '../domain/git-history-source.ts';
import { blobLines } from './blob-lines.ts';
import { git } from './git.ts';

const FIELD_MARK = '\u0000';
const FIELDS_PER_COMMIT = 2;
const LOG_OPTIONS = [
  '--first-parent',
  '--diff-merges=first-parent',
  '--root',
  '--no-renames',
  '--ignore-submodules=all',
  '--raw',
  '--no-abbrev',
  '--numstat',
  '--format=%x00%cI%x00',
];

interface UncountedChange {
  delta: LineDelta;
  before: string;
  after: string;
}

function parseCommit(committedAt: string, changes: string, uncounted: UncountedChange[]): LineDelta {
  const delta = { committedAt, additions: 0, deletions: 0 };
  const blobs = new Map<string, { before: string; after: string }>();
  for (const line of changes.split('\n')) {
    const [first = '', second, third] = line.split('\t');
    if (first.startsWith(':')) {
      const [, , before = '', after = ''] = first.split(' ');
      blobs.set(second ?? '', { before, after });
    } else if (third !== undefined) {
      const changed = blobs.get(third);
      if (first === '-' && changed) uncounted.push({ delta, ...changed });
      else {
        delta.additions += Number(first);
        delta.deletions += Number(second);
      }
    }
  }
  return delta;
}

async function countFromBlobs(cwd: string, uncounted: UncountedChange[]): Promise<void> {
  const ids = uncounted.flatMap(({ before, after }) => [before, after]);
  const lines = await blobLines(cwd, ids);
  for (const { delta, before, after } of uncounted) {
    delta.additions += lines.get(after) ?? 0;
    delta.deletions += lines.get(before) ?? 0;
  }
}

export async function lineDeltas(cwd: string, branch: string): Promise<LineDelta[]> {
  const fields = (await git(cwd, ['log', branch, ...LOG_OPTIONS])).split(FIELD_MARK).slice(1);
  const uncounted: UncountedChange[] = [];
  const deltas = Array.from({ length: fields.length / FIELDS_PER_COMMIT }, (_, index) => {
    const [committedAt = '', changes = ''] = fields.slice(index * FIELDS_PER_COMMIT);
    return parseCommit(committedAt, changes, uncounted);
  });
  await countFromBlobs(cwd, uncounted);
  return deltas;
}
