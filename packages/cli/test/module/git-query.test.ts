import { gitHistorySource } from '@fluxion/git-history/adapters';
import { gitSandbox, type GitSandbox } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';

const app = { path: 'app', repository: { host: 'gitlab.com', owner: 'acme', name: 'app' } };
let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

test('aGitQueryCountsBotCommitsOfTheDefaultBranchAndLeavesMergeCommitsOut', async () => {
  sandbox
    .repository('app')
    .commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } })
    .branch('feature')
    .commit({ on: '2026-03-03T10:00:00Z', files: { 'b.txt': 2 }, author: 'renovate[bot] <bot@example.com>' })
    .switchTo('main')
    .merge('feature', { on: '2026-03-04T10:00:00Z' });
  const dependencies = composeCli(
    adaptersOver({ gitHistory: gitHistorySource, repositories: locatorOf(sandbox.root, () => [app]) }),
  );
  const range = ['--since', '2026-03-01', '--until', '2026-03-31'];

  const outcome = await outcomeOf(dependencies, ['git', 'commits', 'total', 'monthly', ...range]);

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: 'period   commits  n\n2026-03  2        2\n' });
});
