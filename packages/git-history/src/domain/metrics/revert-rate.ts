import type { CommitActivity } from '#src/domain/git-history-source.ts';
import { percentShare } from '@fluxion/insight';

const REVERT_SUBJECT_START = 'Revert "';

export function isRevertSubject(subject: string): boolean {
  return subject.startsWith(REVERT_SUBJECT_START);
}

export function revertCount(commits: readonly CommitActivity[]): number {
  return commits.filter(({ isRevert }) => isRevert).length;
}

export function revertShare(commits: readonly CommitActivity[]): number | undefined {
  return percentShare(revertCount(commits), commits.length);
}

export function revertDetail(commits: readonly CommitActivity[]): string | undefined {
  return commits.length === 0 ? undefined : `${revertCount(commits)} of ${commits.length} commits`;
}
