import {
  InMemoryAutoSaveSetting,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type RepositoryRef,
} from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf, printed } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const april = { since: '2026-04-01', until: '2026-04-30' };

async function cachedInApril(...repositories: RepositoryRef[]) {
  const localCache = new InMemoryLocalCache();
  await Promise.all(repositories.map((repository) => localCache.write(repository, april, [])));
  const checkouts = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  return { localCache, dependencies: composeCli(adaptersOver({ localCache, repositories: checkouts })) };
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

test('cacheSaveSkipsAMonthThatIsAlreadyCached', async () => {
  const { dependencies } = await cachedInApril(web);
  const range = ['--since', '2026-04-01', '--until', '2026-04-30'];

  const outcome = await outcomeOf(dependencies, ['cache', 'save', ...range]);

  expect(outcome).toEqual(
    printed('github.com/acme/web 2026-04: skipped, already cached (--force saves it again)\nSaved 0, skipped 1\n'),
  );
});

async function afterTurningAutoSave(autoSave: InMemoryAutoSaveSetting, state: string) {
  const outcome = await outcomeOf(composeCli(adaptersOver({ autoSave })), ['cache', 'auto', state]);
  return { outcome, on: await autoSave.isOn() };
}

test('cacheAutoOnTurnsAutoSaveOn', async () => {
  const result = await afterTurningAutoSave(new InMemoryAutoSaveSetting(), 'on');

  expect(result).toEqual({
    outcome: printed('Auto-save is on: ended months that Fluxion fetches are written to the local cache.\n'),
    on: true,
  });
});

test('cacheAutoOffTurnsAutoSaveOff', async () => {
  const autoSave = new InMemoryAutoSaveSetting();
  await autoSave.turn(true);

  const result = await afterTurningAutoSave(autoSave, 'off');

  expect(result).toEqual({
    outcome: printed('Auto-save is off: nothing is written to the local cache unless you save a range.\n'),
    on: false,
  });
});
