import {
  InMemoryExportStore,
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  type LocalCache,
  type RepositoryRef,
  type RepositoryUsage,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const web: RepositoryRef = { host: 'ghe.example.com', owner: 'team', name: 'web' };
const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const march = { since: '2026-03-01', until: '2026-03-31' };
const april = { since: '2026-04-01', until: '2026-04-30' };

function runnerOf(localCache: LocalCache) {
  const runners = composeRunners({
    pullRequests: new InMemoryPullRequestSource(),
    repositories: locatorOf('/work', () => []),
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
  return async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
}

async function filled(): Promise<InMemoryLocalCache> {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, march, []);
  await localCache.write(web, april, []);
  await localCache.write(api, april, []);
  return localCache;
}

function usageOnly(usage: RepositoryUsage[]): LocalCache {
  const localCache = new InMemoryLocalCache();
  localCache.usage = () => Promise.resolve(usage);
  return localCache;
}

test('cacheStatusPrintsTheTotalAndALinePerRepository', async () => {
  const run = runnerOf(await filled());

  const outcome = await run('cache', 'status');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: [
      'Local cache: 6 B, 3 months in 2 repositories',
      'ghe.example.com/team/web  2 months  4 B',
      'github.com/acme/api       1 month   2 B',
      '',
    ].join('\n'),
  });
});

test('cacheStatusMarksOutdatedMonthsAndFormerRepositories', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, march, [], { former: true });
  localCache.writeOutdated(web, april);

  const outcome = await runnerOf(localCache)('cache', 'status');

  expect(outcome.stdout).toContain(
    'ghe.example.com/team/web  2 months  3 B  1 saved by an older version  former repository\n',
  );
});

test('cacheStatusPrintsSizesInHumanUnits', async () => {
  const usage = (name: string, bytes: number) => ({
    repository: { host: 'github.com', owner: 'acme', name },
    months: 1,
    cachedMonths: [{ month: '2026-01', bytes, outdated: false }],
    bytes,
    outdatedMonths: 0,
    former: false,
  });
  const run = runnerOf(usageOnly([usage('a', 1536), usage('b', 5 * 1024 * 1024), usage('c', 3 * 1024 ** 3)]));

  const outcome = await run('cache', 'status');

  expect(outcome.stdout.split('\n').map((line) => line.split(/\s{2,}|, /).at(-1))).toEqual([
    '3 months in 3 repositories',
    '1.5 KB',
    '5.0 MB',
    '3.0 GB',
    '',
  ]);
});

test('cacheStatusSaysWhenTheLocalCacheIsEmpty', async () => {
  const outcome = await runnerOf(new InMemoryLocalCache())('cache', 'status');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'The local cache is empty. fluxion cache save fills it.\n',
  });
});

test('cacheClearDeletesEveryMonthWithoutAPrompt', async () => {
  const localCache = await filled();

  const outcome = await runnerOf(localCache)('cache', 'clear');

  expect({ outcome, left: await localCache.usage() }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Deleted 3 months in 2 repositories (6 B) from the local cache. Migration exports are kept.\n',
    },
    left: [],
  });
});

test('cacheClearWithARepositoryDeletesOnlyThatRepository', async () => {
  const localCache = await filled();

  const outcome = await runnerOf(localCache)('cache', 'clear', '--repo', 'ghe.example.com/team/web');

  expect({ outcome, left: (await localCache.usage()).map((usage) => usage.repository) }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Deleted 2 months of ghe.example.com/team/web (4 B) from the local cache.\n',
    },
    left: [api],
  });
});

test('cacheClearWithAnUnknownRepositoryIsAUsageError', async () => {
  const localCache = await filled();

  const outcome = await runnerOf(localCache)('cache', 'clear', '--repo', 'github.com/acme/docs');

  expect({ outcome, left: (await localCache.usage()).length }).toEqual({
    outcome: {
      code: 1,
      stdout: '',
      stderr:
        'error: The local cache holds nothing for github.com/acme/docs. It holds: ghe.example.com/team/web, github.com/acme/api\n',
    },
    left: 2,
  });
});

test('cacheClearWithARepositoryNotWrittenAsHostOwnerAndNameIsAUsageError', async () => {
  const outcome = await runnerOf(await filled())('cache', 'clear', '--repo', 'team/web');

  expect(outcome).toEqual({
    code: 1,
    stdout: '',
    stderr: 'error: Invalid repository "team/web". Use host/owner/name, such as github.com/acme/api\n',
  });
});
