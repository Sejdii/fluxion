export const MINIMUM_GIT = '2.41';

export interface LineDelta {
  committedAt: string;
  additions: number;
  deletions: number;
}

export interface CommitActivity extends LineDelta {
  isRevert: boolean;
  authorEmail: string;
  coAuthorEmails: string[];
}

export type GitProblem = 'noGit' | 'oldGit' | 'noCommits' | 'noDefaultBranch';

export interface GitRepository {
  path: string;
  name: string;
  host?: string;
}

export interface GitRepositoryFinder {
  find(): Promise<GitRepository[]>;
}

export interface GitHistorySource {
  problemWith(path: string): Promise<GitProblem | undefined>;
  isShallow(path: string): Promise<boolean>;
  defaultBranchCommits(path: string): Promise<CommitActivity[]>;
  defaultBranchLineDeltas(path: string): Promise<LineDelta[]>;
}
