import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type PullRequestActivity,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const checkout = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };
const ann = { login: 'ann', isBot: false };
const bob = { login: 'bob', isBot: false };

function pullRequest(number: number, mergedAt: string, commented: boolean): PullRequestActivity {
  return {
    number,
    author: ann,
    createdAt: '2026-01-01T00:00:00Z',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: commented ? [{ actor: bob, at: new Date(Date.parse(mergedAt) - 3_600_000).toISOString() }] : [],
    reviewComments: [],
    reviews: [],
  };
}

function mergedIn(month: string, commented: number, uncommented: number): PullRequestActivity[] {
  return Array.from({ length: commented + uncommented }, (_, index) =>
    pullRequest(Number(month.replace('-', '')) * 100 + index, `${month}-10T12:00:00Z`, index < commented),
  );
}

async function run(pullRequests: PullRequestActivity[], ...args: string[]) {
  const source = new InMemoryPullRequestSource();
  source.set(checkout.repository, pullRequests);
  const runners = composeRunners({
    pullRequests: source,
    gitHistory: { read: () => Promise.reject(new Error('unused')) } as never,
    repositories: locatorOf('/work', () => [checkout]),
    githubAccess: () => Promise.resolve({ state: 'missing' }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-04-20T10:00:00Z'),
  });
  const outcome = { code: -1, stdout: '', stderr: '' };
  outcome.code = await runCli(
    ['pr', 'commentedPrs', 'share', 'monthly', '--since', '2026-01-01', '--until', '2026-04-20', ...args],
    runners,
    {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    },
  );
  return outcome;
}

test('printsThePercentageWithOneDecimalAndFlagsLowSamples', async () => {
  const outcome = await run([...mergedIn('2026-01', 1, 6), ...mergedIn('2026-02', 1, 1)]);

  expect(outcome.stdout).toBe(
    [
      'period                 commentedPrs (share)  n',
      '2026-01                14.3%                 7',
      '2026-02                50.0% (low n)         2',
      '2026-03                -                     0',
      '2026-04 (in progress)  -                     0',
      '',
    ].join('\n'),
  );
});

test('theJsonRowsCarryTheShare', async () => {
  const outcome = await run(mergedIn('2026-01', 4, 1), '--json');

  expect(JSON.parse(outcome.stdout).rows[0]).toMatchObject({ period: '2026-01', n: 5, value: 80 });
});
