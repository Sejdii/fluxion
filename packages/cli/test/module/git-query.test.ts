import { gitHistorySource } from '@fluxion/git-history/adapters';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeCli } from '../../src/composition.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';
import { gitCheckout } from './git-checkout.js';

const app = { path: 'app', repository: { host: 'gitlab.com', owner: 'acme', name: 'app' } };
let checkout: ReturnType<typeof gitCheckout>;

beforeEach(() => {
  checkout = gitCheckout();
});

afterEach(() => checkout.remove());

test('aGitQueryCountsBotCommitsOfTheDefaultBranchAndLeavesMergeCommitsOut', async () => {
  checkout.commitFile('2026-03-02T10:00:00Z', 'a.txt', 3);
  checkout.git('2026-03-03T10:00:00Z', 'checkout', '-q', '-b', 'feature');
  checkout.commitFile('2026-03-03T10:00:00Z', 'b.txt', 2, '--author', 'renovate[bot] <bot@example.com>');
  checkout.git('2026-03-04T10:00:00Z', 'checkout', '-q', 'main');
  checkout.git('2026-03-04T10:00:00Z', 'merge', '-q', '--no-ff', '-m', 'merge feature', 'feature');
  const dependencies = composeCli(
    adaptersOver({ gitHistory: gitHistorySource, repositories: locatorOf(checkout.workDir, () => [app]) }),
  );
  const range = ['--since', '2026-03-01', '--until', '2026-03-31'];

  const outcome = await outcomeOf(dependencies, ['git', 'commits', 'total', 'monthly', ...range]);

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: 'period   commits  n\n2026-03  2        2\n' });
});
