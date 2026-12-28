import type { CommitActivity, GitHistorySource, GitProblem, LineDelta } from '#src/domain/git-history-source.ts';

export class InMemoryGitHistorySource implements GitHistorySource {
  private readonly commits = new Map<string, CommitActivity[]>();
  private readonly problems = new Map<string, GitProblem>();
  private readonly shallow = new Set<string>();

  set(path: string, commits: CommitActivity[]): void {
    this.commits.set(path, commits);
    this.problems.delete(path);
  }

  markShallow(path: string): void {
    this.shallow.add(path);
  }

  isShallow(path: string): Promise<boolean> {
    return Promise.resolve(this.shallow.has(path));
  }

  failWith(path: string, problem: GitProblem): void {
    this.problems.set(path, problem);
  }

  problemWith(path: string): Promise<GitProblem | undefined> {
    const problem = this.problems.get(path) ?? (this.commits.get(path)?.length === 0 ? 'noCommits' : undefined);
    return Promise.resolve(problem);
  }

  defaultBranchCommits(path: string): Promise<CommitActivity[]> {
    return Promise.resolve(this.commits.get(path) ?? []);
  }

  defaultBranchLineDeltas(path: string): Promise<LineDelta[]> {
    return this.defaultBranchCommits(path);
  }
}
