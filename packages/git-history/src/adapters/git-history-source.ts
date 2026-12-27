import { execFile } from 'node:child_process';
import type { CommitActivity, GitHistorySource, GitProblem } from '../domain/git-history-source.ts';
import { isRevertSubject } from '../domain/metrics/revert-rate.ts';

const FIELD_MARK = '\u0000';
const FIELDS_PER_COMMIT = 5;
const LOG_FORMAT = '--format=%x00%cI%x00%ae%x00%s%x00%B%x00';
const CO_AUTHOR_LINE = /^[ \t]*co-authored-by:[^<\n]*<([^<>\n]+)>\s*$/gim;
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

function coAuthorEmailsOf(message: string): string[] {
  return [...message.matchAll(CO_AUTHOR_LINE)].map(([, email = '']) => email);
}

function commitOf([committedAt = '', authorEmail = '', subject = '', message = '', numstat = '']: string[]) {
  const commit: CommitActivity = {
    committedAt,
    additions: 0,
    deletions: 0,
    isRevert: isRevertSubject(subject),
    authorEmail,
    coAuthorEmails: coAuthorEmailsOf(message),
  };
  for (const line of numstat.split('\n')) {
    const [added, deleted] = line.split('\t');
    if (deleted === undefined) continue;
    commit.additions += linesOf(added);
    commit.deletions += linesOf(deleted);
  }
  return commit;
}

function parseCommits(log: string): CommitActivity[] {
  const fields = log.split(FIELD_MARK).slice(1);
  return Array.from({ length: fields.length / FIELDS_PER_COMMIT }, (_, index) =>
    commitOf(fields.slice(index * FIELDS_PER_COMMIT, (index + 1) * FIELDS_PER_COMMIT)),
  );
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
    return parseCommits(await git(path, ['log', branch, '--no-merges', '--numstat', '-M', LOG_FORMAT]));
  },
};
