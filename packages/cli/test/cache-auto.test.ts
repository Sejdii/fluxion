import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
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

function world(autoSave = new InMemoryAutoSaveSetting()) {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-04-10'), mergedOn('2026-05-10')]);
  const localCache = new InMemoryLocalCache();
  const runners = composeRunners({
    pullRequests: source,
    repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache,
    autoSave,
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
  return { autoSave, localCache, run };
}

test('cacheAutoOnStoresTheSettingAndPrintsTheNewState', async () => {
  const { autoSave, run } = world();

  const outcome = await run('cache', 'auto', 'on');

  expect({ outcome, on: await autoSave.isOn() }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Auto-save is on: ended months that Fluxion fetches are written to the local cache.\n',
    },
    on: true,
  });
});

test('cacheAutoOffStoresTheSettingAndPrintsTheNewState', async () => {
  const { autoSave, run } = world(new InMemoryAutoSaveSetting(true));

  const outcome = await run('cache', 'auto', 'off');

  expect({ outcome, on: await autoSave.isOn() }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Auto-save is off: nothing is written to the local cache unless you save a range.\n',
    },
    on: false,
  });
});

test('cacheAutoWithAnythingButOnOrOffIsAUsageError', async () => {
  const { autoSave, run } = world();

  const outcome = await run('cache', 'auto', 'yes');

  expect({ code: outcome.code, on: await autoSave.isOn() }).toEqual({ code: 1, on: false });
});

test('withAutoSaveOnAMetricQueryWritesTheEndedMonthsItFetches', async () => {
  const { localCache, run } = world(new InMemoryAutoSaveSetting(true));

  await run('pr', 'prsMerged', 'total', 'monthly', '--since', '2026-04-01');

  expect((await localCache.usage()).map((usage) => [usage.repository, usage.months])).toEqual([[web, 1]]);
  expect(localCache.savedPullRequests(web, april)).toEqual([mergedOn('2026-04-10')]);
});

test('withAutoSaveOffAMetricQueryWritesNothing', async () => {
  const { localCache, run } = world();

  await run('pr', 'prsMerged', 'total', 'monthly', '--since', '2026-04-01');

  expect(await localCache.usage()).toEqual([]);
});
