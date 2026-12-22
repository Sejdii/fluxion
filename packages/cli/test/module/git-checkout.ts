import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function git(repoDir: string, date: string, ...args: string[]): void {
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  execFileSync('git', ['-c', 'user.name=Ann', '-c', 'user.email=ann@example.com', ...args], { cwd: repoDir, env });
}

export function gitCheckout() {
  const workDir = mkdtempSync(join(tmpdir(), 'fluxion-module-'));
  const repoDir = join(workDir, 'app');
  execFileSync('git', ['init', '-q', '-b', 'main', repoDir]);
  const run = (date: string, ...args: string[]) => git(repoDir, date, ...args);
  const commitFile = (date: string, file: string, lines: number, ...args: string[]) => {
    writeFileSync(join(repoDir, file), 'line\n'.repeat(lines));
    run(date, 'add', file);
    run(date, 'commit', '-q', '-m', file, ...args);
  };
  const remove = () => rmSync(workDir, { recursive: true, force: true });
  return { workDir, git: run, commitFile, remove };
}
