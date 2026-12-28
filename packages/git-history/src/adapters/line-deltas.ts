import type { LineDelta } from '#src/domain/git-history-source.ts';
import { blobLines } from '#src/adapters/blob-lines.ts';
import { git } from '#src/adapters/git.ts';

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

const GITLINK_MODE = '160000';
const NOTHING = '0';

interface BlobPair {
  before: string;
  after: string;
  gitlink: boolean;
}

interface UncountedChange extends BlobPair {
  delta: LineDelta;
}

function blobPairOf(raw: string): BlobPair {
  const [oldMode = '', newMode, oldId = '', newId = ''] = raw.slice(1).split(' ');
  const fileId = (mode: string | undefined, id: string) => (mode === GITLINK_MODE ? NOTHING : id);
  const gitlink = oldMode === GITLINK_MODE || newMode === GITLINK_MODE;
  return { before: fileId(oldMode, oldId), after: fileId(newMode, newId), gitlink };
}

async function withoutAttributes(cwd: string): Promise<NodeJS.ProcessEnv> {
  const emptyTree = await git(cwd, ['hash-object', '-t', 'tree', '--stdin'], { input: '' });
  return { GIT_ATTR_SOURCE: emptyTree.trim() };
}

function parseCommit(committedAt: string, changes: string, uncounted: UncountedChange[]): LineDelta {
  const delta = { committedAt, additions: 0, deletions: 0 };
  const blobs = new Map<string, BlobPair>();
  for (const line of changes.split('\n')) {
    const fields = line.split('\t');
    if (line.startsWith(':')) {
      const [raw = '', path = ''] = fields;
      blobs.set(path, blobPairOf(raw));
      continue;
    }
    const [added, deleted, path] = fields;
    if (path === undefined) continue;
    const changed = blobs.get(path);
    if (changed && (added === '-' || changed.gitlink)) uncounted.push({ delta, ...changed });
    else {
      delta.additions += Number(added);
      delta.deletions += Number(deleted);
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
  const log = await git(cwd, ['log', branch, ...LOG_OPTIONS], { env: await withoutAttributes(cwd) });
  const fields = log.split(FIELD_MARK).slice(1);
  const uncounted: UncountedChange[] = [];
  const deltas = Array.from({ length: fields.length / FIELDS_PER_COMMIT }, (_, index) => {
    const [committedAt = '', changes = ''] = fields.slice(index * FIELDS_PER_COMMIT);
    return parseCommit(committedAt, changes, uncounted);
  });
  await countFromBlobs(cwd, uncounted);
  return deltas;
}
