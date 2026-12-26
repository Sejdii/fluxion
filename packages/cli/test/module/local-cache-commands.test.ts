import { InMemoryLocalCache, InMemoryPullRequestSource, type RepositoryRef } from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeCli } from '../../src/composition.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';
import { mergedOn, web } from './merged-pull-request.js';

const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const april = { since: '2026-04-01', until: '2026-04-30' };

async function cachedInApril(...repositories: RepositoryRef[]) {
  const localCache = new InMemoryLocalCache();
  await Promise.all(repositories.map((repository) => localCache.write(repository, april, [])));
  return { localCache, dependencies: composeCli(adaptersOver({ localCache })) };
}

async function cachedRepositories(localCache: InMemoryLocalCache) {
  return (await localCache.usage()).map((usage) => usage.repository);
}

test('cacheSaveWritesTheEndedMonthsOfTheRange', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-04-10'), mergedOn('2026-05-10', 2)]);
  const localCache = new InMemoryLocalCache();
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories, localCache }));
  const range = ['--since', '2026-04-01', '--until', '2026-05-20'];

  const outcome = await outcomeOf(dependencies, ['cache', 'save', ...range]);

  expect({ outcome, april: localCache.savedPullRequests(web, april) }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'github.com/acme/web 2026-04: saved 1 merged pull requests\nSaved 1, skipped 0\n',
    },
    april: [mergedOn('2026-04-10')],
  });
});

test('cacheStatusPrintsTheSizeInTotalAndPerRepository', async () => {
  const { dependencies } = await cachedInApril(web, api);

  const outcome = await outcomeOf(dependencies, ['cache', 'status']);

  const stdout = [
    'Local cache: 4 B, 2 months in 2 repositories',
    'github.com/acme/api  1 month  2 B',
    'github.com/acme/web  1 month  2 B',
    '',
  ].join('\n');
  expect(outcome).toEqual({ code: 0, stderr: '', stdout });
});

test('cacheClearDeletesEveryRepository', async () => {
  const { localCache, dependencies } = await cachedInApril(web, api);

  const outcome = await outcomeOf(dependencies, ['cache', 'clear']);

  expect({ outcome, cached: await cachedRepositories(localCache) }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Deleted 2 months in 2 repositories (4 B) from the local cache. Migration exports are kept.\n',
    },
    cached: [],
  });
});

test('cacheClearOfOneRepositoryKeepsTheOthers', async () => {
  const { localCache, dependencies } = await cachedInApril(web, api);

  const outcome = await outcomeOf(dependencies, ['cache', 'clear', '--repo', 'github.com/acme/api']);

  expect({ outcome, cached: await cachedRepositories(localCache) }).toEqual({
    outcome: { code: 0, stderr: '', stdout: 'Deleted 1 month of github.com/acme/api (2 B) from the local cache.\n' },
    cached: [web],
  });
});
