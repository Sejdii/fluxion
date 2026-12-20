import { execFile } from 'node:child_process';
import { isRevertSubject, type CommitActivity, type GitHistorySource, type GitProblem } from '@fluxion/core';

const COMMIT_MARK = '\u0000';
const NO_LIMIT = Infinity;
const DEFAULT_BRANCH_CANDIDATES = ['refs/remotes/origin/HEAD', 'refs/heads/main', 'refs/heads/master'];

class GitMissing extends Error {}

function git(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, maxBuffer: NO_LIMIT }, (error, stdout) => {
      if (!error) return resolve(stdout);
      return reject((error as NodeJS.ErrnoException).code === 'ENOENT' ? new GitMissing('git was not found') : error);
    });
  });
}

async function resolves(cwd: string, ref: string): Promise<boolean> {
  return git(cwd, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).then(
    () => true,
    (error: unknown) => {
      if (error instanceof GitMissing) throw error;
      return false;
    },
  );
}

async function defaultBranch(cwd: string): Promise<string | undefined> {
  for (const candidate of DEFAULT_BRANCH_CANDIDATES) if (await resolves(cwd, candidate)) return candidate;
  return undefined;
}

async function hasCommits(cwd: string): Promise<boolean> {
  return (await git(cwd, ['rev-list', '-n', '1', '--all'])).trim() !== '';
}

async function problemOf(cwd: string): Promise<GitProblem | null> {
  if (!(await hasCommits(cwd))) return 'noCommits';
  return (await defaultBranch(cwd)) ? null : 'noDefaultBranch';
}

function linesOf(field: string | undefined): number {
  return field === undefined || !/^\d+$/.test(field) ? 0 : Number(field);
}

export function parseCommits(log: string): CommitActivity[] {
  const commits: CommitActivity[] = [];
  for (const line of log.split('\n')) {
    if (line.startsWith(COMMIT_MARK)) {
      const [committedAt = '', ...subject] = line.slice(COMMIT_MARK.length).split(' ');
      commits.push({ committedAt, additions: 0, deletions: 0, isRevert: isRevertSubject(subject.join(' ')) });
      continue;
    }
    const [added, deleted] = line.split('\t');
    const current = commits.at(-1);
    if (current && deleted !== undefined) {
      current.additions += linesOf(added);
      current.deletions += linesOf(deleted);
    }
  }
  return commits;
}

async function shallowRepository(cwd: string): Promise<boolean> {
  return (await git(cwd, ['rev-parse', '--is-shallow-repository'])).trim() === 'true';
}

export const gitHistorySource: GitHistorySource = {
  isShallow: shallowRepository,
  problemWith: (path) =>
    problemOf(path).catch((error: unknown) => {
      if (error instanceof GitMissing) return 'noGit';
      throw error;
    }),
  defaultBranchCommits: async (path) => {
    const branch = await defaultBranch(path);
    if (!branch) return [];
    return parseCommits(await git(path, ['log', branch, '--no-merges', '--numstat', '-M', '--format=%x00%cI %s']));
  },
};
