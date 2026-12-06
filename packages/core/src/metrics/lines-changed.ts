import type { CommitActivity, GitProblem } from '../source/git-history-source.js';
import type { MetricInfo } from './metric-info.js';

export const LINE_PARTS = ['changed', 'added', 'deleted'] as const;
export type LinePart = (typeof LINE_PARTS)[number];

export interface LineTotals {
  added: number;
  deleted: number;
  changed: number;
}

export interface CommitMetricDefinition extends MetricInfo {
  headline(totals: LineTotals, part: LinePart): number;
}

export function linesOf(commits: readonly CommitActivity[]): LineTotals {
  const added = commits.reduce((sum, commit) => sum + commit.additions, 0);
  const deleted = commits.reduce((sum, commit) => sum + commit.deletions, 0);
  return { added, deleted, changed: added + deleted };
}

export const linesChanged: CommitMetricDefinition = {
  id: 'linesChanged',
  family: 'git',
  description:
    'Lines added plus lines deleted by the commits on the default branch; a total over the period, not PR size (use --part added|deleted|changed)',
  statistics: ['total'],
  unit: 'lines',
  headline: (totals, part) => totals[part],
};

const REASONS: Record<GitProblem, (name: string) => string> = {
  noGit: (name) => `${name} needs git, which was not found`,
  noCommits: (name) => `${name} has no commits yet, so there is no history to read`,
  noDefaultBranch: (name) =>
    `${name} has no default branch: origin/HEAD, a local main and a local master were all not found`,
};

export interface ShallowNote {
  repository: string;
  oldestCommit: string;
  text: string;
}

export function shallowNoteOf(repository: string, oldestCommit: string): ShallowNote {
  const text = `${repository} is a shallow clone: history before ${oldestCommit}, its oldest commit present, is incomplete, so earlier periods are not a quiet start`;
  return { repository, oldestCommit, text };
}

export function gitProblemText(name: string, problem: GitProblem): string {
  return REASONS[problem](name);
}
