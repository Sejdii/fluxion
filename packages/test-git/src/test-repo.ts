import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { datedEnvironment, isolatedEnvironment } from '#src/environment.ts';

export interface TestCommit {
  message?: string;
  on?: string;
  author?: string;
  files?: Record<string, number>;
}

export interface TestRepo {
  directory: string;
  remote(name: string, url: string): TestRepo;
  commit(commit?: TestCommit): TestRepo;
  branch(name: string): TestRepo;
  switchTo(name: string): TestRepo;
  merge(branch: string, commit?: Pick<TestCommit, 'message' | 'on'>): TestRepo;
  git(...args: string[]): string;
  attempt(...args: string[]): { status: number | null; stderr: string };
}

function run(directory: string, args: string[], date?: string): string {
  const env = datedEnvironment(date);
  return execFileSync('git', args, { cwd: directory, env, encoding: 'utf8', stdio: 'pipe' });
}

function attempt(directory: string, args: string[]) {
  const env = isolatedEnvironment();
  const { status, stderr } = spawnSync('git', args, { cwd: directory, env, encoding: 'utf8' });
  return { status, stderr };
}

function addFiles(directory: string, files: Record<string, number>): void {
  for (const [file, lines] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), 'line\n'.repeat(lines));
    run(directory, ['add', '--', file]);
  }
}

function commitIn(directory: string, { message = 'change', on, author, files = {} }: TestCommit): void {
  addFiles(directory, files);
  const authorship = author === undefined ? [] : ['--author', author];
  const args = ['commit', '-q', '--allow-empty', '--allow-empty-message', '-m', message, ...authorship];
  run(directory, args, on);
}

export function createRepo(directory: string): TestRepo {
  mkdirSync(directory, { recursive: true });
  run(directory, ['init', '-q', '--initial-branch=main']);
  const chain = (args: string[], date?: string): TestRepo => {
    run(directory, args, date);
    return repo;
  };
  const repo: TestRepo = {
    directory,
    remote: (name, url) => chain(['remote', 'add', name, url]),
    commit: (commit = {}) => {
      commitIn(directory, commit);
      return repo;
    },
    branch: (name) => chain(['switch', '-q', '--create', name]),
    switchTo: (name) => chain(['switch', '-q', name]),
    merge: (branch, { message = `merge ${branch}`, on } = {}) =>
      chain(['merge', '-q', '--no-ff', '-m', message, branch], on),
    git: (...args) => run(directory, args),
    attempt: (...args) => attempt(directory, args),
  };
  return repo;
}
