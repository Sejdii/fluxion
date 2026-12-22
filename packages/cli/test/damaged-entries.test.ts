import { readDashboard } from './read-dashboard.js';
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
import { composeDashboard, composeRunners, type Adapters } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
const march = { since: '2026-03-01', until: '2026-03-31' };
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

function adapters(): Adapters & { localCache: InMemoryLocalCache } {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-03-10'), mergedOn('2026-04-10')]);
  return {
    pullRequests: source,
    repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
}

async function run(world: Adapters, ...args: string[]) {
  const outcome = { code: -1, stdout: '', stderr: '' };
  outcome.code = await runCli(args, composeRunners(world), {
    stdout: (text) => (outcome.stdout += text),
    stderr: (text) => (outcome.stderr += text),
  });
  return outcome;
}

test('aMetricQueryWarnsOnStderrOncePerRepositoryAboutDamagedEntries', async () => {
  const world = adapters();
  world.localCache.writeDamaged(web, march);
  world.localCache.writeDamaged(web, april);

  const outcome = await run(world, 'pr', 'prsMerged', 'total', 'monthly', '--since', '2026-03-01');

  expect({ code: outcome.code, stderr: outcome.stderr }).toEqual({
    code: 0,
    stderr:
      'warning: 2 cached months of github.com/acme/web (2026-03, 2026-04) could not be read and were fetched again ' +
      'from GitHub. The files were replaced.\n',
  });
});

test('aMetricQueryOverAnOutdatedEntryPrintsNoWarning', async () => {
  const world = adapters();
  world.localCache.writeOutdated(web, april);

  const outcome = await run(world, 'pr', 'prsMerged', 'total', 'monthly', '--since', '2026-04-01');

  expect(outcome.stderr).toBe('');
});

test('theDashboardResponseCarriesTheDamagedEntries', async () => {
  const world = adapters();
  world.localCache.writeDamaged(web, april);
  const dashboard = await composeDashboard(world, {});

  const response = await readDashboard(dashboard, { period: 'monthly', since: '2026-04-01', until: '2026-04-30' });

  expect(response.damaged).toEqual([{ repository: 'github.com/acme/web', months: ['2026-04'] }]);
});

test('theDashboardDoesNotReportAReplacedEntryOnTheNextLoad', async () => {
  const world = adapters();
  world.localCache.writeDamaged(web, april);
  const dashboard = await composeDashboard(world, {});
  const query = { period: 'monthly', since: '2026-04-01', until: '2026-04-30' };
  await readDashboard(dashboard, query);
  await dashboard.refresh();

  const response = await readDashboard(dashboard, query);

  expect(response.damaged).toBeUndefined();
});
