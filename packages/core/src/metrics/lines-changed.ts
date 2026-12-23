import type { CommitActivity, GitProblem } from '../source/git-history-source.js';

export const LINE_PARTS = ['changed', 'added', 'deleted'] as const;
export type LinePart = (typeof LINE_PARTS)[number];

export interface LineTotals {
  added: number;
  deleted: number;
  changed: number;
}

export function linesOf(commits: readonly CommitActivity[]): LineTotals {
  const added = commits.reduce((sum, commit) => sum + commit.additions, 0);
  const deleted = commits.reduce((sum, commit) => sum + commit.deletions, 0);
  return { added, deleted, changed: added + deleted };
}

const REASONS: Record<GitProblem, (name: string) => string> = {
  noGit: (name) => `${name} needs git, which was not found`,
  noCommits: (name) => `${name} has no commits yet, so there is no history to read`,
  noDefaultBranch: (name) =>
    `${name} has no default branch: origin/HEAD, a local main and a local master were all not found`,
};

export function gitProblemText(name: string, problem: GitProblem): string {
  return REASONS[problem](name);
}
