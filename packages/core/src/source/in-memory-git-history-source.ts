import type { CommitActivity, GitHistorySource, GitProblem } from './git-history-source.js';

export class InMemoryGitHistorySource implements GitHistorySource {
  private readonly commits = new Map<string, CommitActivity[]>();
  private readonly problems = new Map<string, GitProblem>();

  set(path: string, commits: CommitActivity[]): void {
    this.commits.set(path, commits);
    this.problems.delete(path);
  }

  failWith(path: string, problem: GitProblem): void {
    this.problems.set(path, problem);
  }

  problemWith(path: string): Promise<GitProblem | null> {
    const problem = this.problems.get(path) ?? (this.commits.get(path)?.length === 0 ? 'noCommits' : null);
    return Promise.resolve(problem);
  }

  defaultBranchCommits(path: string): Promise<CommitActivity[]> {
    return Promise.resolve(this.commits.get(path) ?? []);
  }
}
