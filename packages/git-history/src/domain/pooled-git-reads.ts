import { calendarDateOf, type DateRange } from '@fluxion/insight';
import { shallowNoteOf, type ShallowNote } from '#src/domain/metrics/shallow-note.ts';
import type { PooledDelta } from '#src/domain/metrics/total-lines.ts';
import type { CommitActivity, GitHistorySource, GitRepository, LineDelta } from '#src/domain/git-history-source.ts';

export type PooledCommit = CommitActivity & { repositoryPath: string };

export interface ReadCommits {
  commits: PooledCommit[];
  shallowNotes: ShallowNote[];
}

const AFTER_ANY_COMMIT = '9999-12-31';

function oldestDate(entries: LineDelta[], timeZone: string): string {
  return entries
    .map(({ committedAt }) => calendarDateOf(committedAt, timeZone))
    .reduce((oldest, date) => (date < oldest ? date : oldest), AFTER_ANY_COMMIT);
}

async function readPooled<Entry extends LineDelta>(
  history: GitHistorySource,
  repositories: GitRepository[],
  readOne: (path: string) => Promise<Entry[]>,
  timeZone: string,
): Promise<{ entries: (Entry & { repositoryPath: string })[]; shallowNotes: ShallowNote[] }> {
  const read = await Promise.all(
    repositories.map(async ({ path, name }) => {
      const [entries, shallow] = await Promise.all([readOne(path), history.isShallow(path)]);
      return { name, entries: entries.map((entry) => ({ ...entry, repositoryPath: path })), shallow };
    }),
  );
  const shallowNotes = read
    .filter(({ shallow }) => shallow)
    .map(({ name, entries }) => shallowNoteOf(name, oldestDate(entries, timeZone)));
  return { entries: read.flatMap((one) => one.entries), shallowNotes };
}

export function within({ since, until }: DateRange, date: string): boolean {
  return since <= date && date <= until;
}

export async function readCommits(
  history: GitHistorySource,
  repositories: GitRepository[],
  range: DateRange,
  timeZone: string,
): Promise<ReadCommits> {
  const readOne = (path: string) => history.defaultBranchCommits(path);
  const { entries, shallowNotes } = await readPooled(history, repositories, readOne, timeZone);
  const commits = entries.filter(({ committedAt }) => within(range, calendarDateOf(committedAt, timeZone)));
  return { commits, shallowNotes };
}

export async function readLineDeltas(
  history: GitHistorySource,
  repositories: GitRepository[],
  timeZone: string,
): Promise<{ deltas: PooledDelta[]; shallowNotes: ShallowNote[] }> {
  const readOne = (path: string) => history.defaultBranchLineDeltas(path);
  const { entries, shallowNotes } = await readPooled(history, repositories, readOne, timeZone);
  const deltas = entries.map((delta) => ({ ...delta, date: calendarDateOf(delta.committedAt, timeZone) }));
  return { deltas, shallowNotes };
}
