export interface CommitActivity {
  committedAt: string;
  additions: number;
  deletions: number;
}

export type GitProblem = 'noGit' | 'noCommits' | 'noDefaultBranch';

export interface GitRepository {
  path: string;
  name: string;
}

export interface GitRepositoryFinder {
  find(): Promise<GitRepository[]>;
}

export interface GitHistorySource {
  problemWith(path: string): Promise<GitProblem | null>;
  defaultBranchCommits(path: string): Promise<CommitActivity[]>;
}
