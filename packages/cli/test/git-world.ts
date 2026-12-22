import { InMemoryGitHistorySource, type CommitActivity, type RepositoryRef } from '@fluxion/core';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { adaptersOver } from './adapters-over.js';
import { locatorOf } from './fake-locator.js';

const app: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'app' };
const lib: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'lib' };

const checkouts = [
  { path: 'app', repository: app },
  { path: 'lib', repository: lib },
];

export function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false };
}

export function gitWorld() {
  const history = new InMemoryGitHistorySource();
  const runners = composeRunners(
    adaptersOver({
      gitHistory: history,
      repositories: locatorOf('/work', (paths) => checkouts.filter(({ path }) => !paths || paths.includes(path))),
      githubAccess: () => Promise.resolve({ state: 'missing' }),
    }),
  );
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return { history, run };
}
