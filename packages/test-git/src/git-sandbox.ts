import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isolatedEnvironment } from '#src/environment.ts';
import { createRepo, type TestRepo } from '#src/test-repo.ts';

export interface GitSandbox {
  root: string;
  env: NodeJS.ProcessEnv;
  path(relative: string): string;
  repository(relative?: string): TestRepo;
  acmeRepository(relative: string): TestRepo;
  remove(): void;
}

export function gitSandbox(): GitSandbox {
  const root = mkdtempSync(join(tmpdir(), 'fluxion-sandbox-'));
  const path = (relative: string) => join(root, relative);
  const repository = (relative = '.') => createRepo(path(relative));
  return {
    root,
    env: isolatedEnvironment(),
    path,
    repository,
    acmeRepository: (relative) =>
      repository(relative).remote('origin', `git@github.com:acme/${relative.replaceAll('/', '-')}.git`),
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}
