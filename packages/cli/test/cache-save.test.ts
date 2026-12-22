import {
  InMemoryExportStore,
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  type PullRequestActivity,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const web: RepositoryRef = { host: 'ghe.example.com', owner: 'team', name: 'web' };
const april = { since: '2026-04-01', until: '2026-04-30' };

function mergedOn(date: string): PullRequestActivity {
  return {
    number: 1,
    author: null,
    createdAt: `${date}T09:00:00Z`,
    mergedAt: `${date}T10:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function world() {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10'), mergedOn('2026-04-10')]);
  const localCache = new InMemoryLocalCache();
  const runners = composeRunners({
    pullRequests: source,
    repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache,
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  });
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return { source, localCache, run };
}

test('cacheSaveSavesTheEndedMonthsOfTheRangeAndSaysSo', async () => {
  const { localCache, run } = world();

  const outcome = await run('cache', 'save', '--since', '2026-04-01', '--until', '2026-05-20');

  expect({ outcome, saved: localCache.savedPullRequests(web, april) }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'ghe.example.com/team/web 2026-04: saved 1 merged pull requests\nSaved 1, skipped 0\n',
    },
    saved: [mergedOn('2026-04-10')],
  });
});

test('cacheSaveSaysWhatItSkipped', async () => {
  const { run } = world();
  await run('cache', 'save', '--since', '2026-04-01', '--until', '2026-04-30');

  const rerun = await run('cache', 'save', '--since', '2026-04-01', '--until', '2026-04-30');

  expect(rerun.stdout).toBe(
    'ghe.example.com/team/web 2026-04: skipped, already cached (--force saves it again)\nSaved 0, skipped 1\n',
  );
});

test('cacheSaveWithForceSavesAgain', async () => {
  const { run } = world();
  await run('cache', 'save', '--since', '2026-04-01', '--until', '2026-04-30');

  const forced = await run('cache', 'save', '--since', '2026-04-01', '--until', '2026-04-30', '--force');

  expect(forced.stdout).toContain('Saved 1, skipped 0');
});

test('aMetricQueryReadsASavedMonthInsteadOfTheHost', async () => {
  const { source, run } = world();
  await run('cache', 'save', '--since', '2026-04-01', '--until', '2026-04-30');
  source.set(web, [mergedOn('2026-04-10'), mergedOn('2026-04-11'), mergedOn('2026-04-12')]);

  const outcome = await run('pr', 'prsMerged', 'total', 'overall', '--since', '2026-04-01', '--until', '2026-04-30');

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: 'period   prsMerged  n\noverall  1          1\n' });
});
