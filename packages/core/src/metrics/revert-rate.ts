import type { CommitActivity } from '../source/git-history-source.js';
import type { MetricInfo } from './metric-info.js';

const PERCENT = 100;
const DECIMALS = 10;
const REVERT_SUBJECT_START = 'Revert "';

export const revertRate: MetricInfo = {
  id: 'revertRate',
  family: 'git',
  description:
    'Share of the commits on the default branch that are revert commits, in percent; a period with no commits has no value',
  statistics: ['share'],
  unit: 'share',
};

export function isRevertSubject(subject: string): boolean {
  return subject.startsWith(REVERT_SUBJECT_START);
}

export function revertCount(commits: readonly CommitActivity[]): number {
  return commits.filter(({ isRevert }) => isRevert).length;
}

export function revertShare(commits: readonly CommitActivity[]): number | null {
  if (commits.length === 0) return null;
  return Math.round((revertCount(commits) / commits.length) * PERCENT * DECIMALS) / DECIMALS;
}

export function revertDetail(commits: readonly CommitActivity[]): string | undefined {
  return commits.length === 0 ? undefined : `${revertCount(commits)} of ${commits.length} commits`;
}
