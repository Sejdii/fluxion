import { UsageError } from '@fluxion/insight';
import type { LocalCacheStatus, LocalCacheUseCases, RepositoryRef, RepositoryUsage } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { fakeLocalCache } from '../../pull-requests/test/domain/use-case-fakes.js';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

const web: RepositoryRef = { host: 'ghe.example.com', owner: 'team', name: 'web' };

function usage(repository: RepositoryRef, months: number, bytes: number, extra: Partial<RepositoryUsage> = {}) {
  return { repository, months, bytes, cachedMonths: [], outdatedMonths: 0, former: false, ...extra };
}

function statusOf(status: LocalCacheStatus) {
  return fakeDependencies({
    localCache: fakeLocalCache({ storage: () => Promise.resolve({ ...status, autoSave: false }) }),
  });
}

async function clear(args: string[], answer: LocalCacheUseCases['clear']) {
  const cleared: (RepositoryRef | undefined)[] = [];
  const dependencies = fakeDependencies({
    localCache: fakeLocalCache({
      clear: (repository) => {
        cleared.push(repository);
        return answer(repository);
      },
    }),
  });
  return { ...(await outcomeOf(dependencies, ['cache', 'clear', ...args])), cleared };
}

test('cacheStatusPrintsTheTotalAndALinePerRepository', async () => {
  const api = { host: 'github.com', owner: 'acme', name: 'api' };
  const dependencies = statusOf({ bytes: 6, months: 3, repositories: [usage(web, 2, 4), usage(api, 1, 2)] });

  const outcome = await outcomeOf(dependencies, ['cache', 'status']);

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
  const marked = usage(web, 2, 3, { outdatedMonths: 1, former: true });
  const dependencies = statusOf({ bytes: 3, months: 2, repositories: [marked] });

  const outcome = await outcomeOf(dependencies, ['cache', 'status']);

  expect(outcome.stdout).toContain(
    'ghe.example.com/team/web  2 months  3 B  1 saved by an older version  former repository\n',
  );
});

test('cacheStatusPrintsSizesInHumanUnits', async () => {
  const sized = (name: string, bytes: number) => usage({ host: 'github.com', owner: 'acme', name }, 1, bytes);
  const repositories = [sized('a', 1536), sized('b', 5 * 1024 * 1024), sized('c', 3 * 1024 ** 3)];

  const outcome = await outcomeOf(statusOf({ bytes: 0, months: 3, repositories }), ['cache', 'status']);

  expect(outcome.stdout.split('\n').map((line) => line.split(/\s{2,}|, /).at(-1))).toEqual([
    '3 months in 3 repositories',
    '1.5 KB',
    '5.0 MB',
    '3.0 GB',
    '',
  ]);
});

test('cacheStatusSaysWhenTheLocalCacheIsEmpty', async () => {
  const outcome = await outcomeOf(statusOf({ bytes: 0, months: 0, repositories: [] }), ['cache', 'status']);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'The local cache is empty. fluxion cache save fills it.\n',
  });
});

test('cacheClearDeletesEveryMonthWithoutAPrompt', async () => {
  const outcome = await clear([], () => Promise.resolve({ repositories: 2, months: 3, bytes: 6 }));

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'Deleted 3 months in 2 repositories (6 B) from the local cache. Migration exports are kept.\n',
    cleared: [undefined],
  });
});

test('cacheClearWithARepositoryDeletesOnlyThatRepository', async () => {
  const outcome = await clear(['--repo', 'ghe.example.com/team/web'], () =>
    Promise.resolve({ repositories: 1, months: 2, bytes: 4 }),
  );

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'Deleted 2 months of ghe.example.com/team/web (4 B) from the local cache.\n',
    cleared: [web],
  });
});

test('cacheClearWithAnUnknownRepositoryIsAUsageError', async () => {
  const outcome = await clear(['--repo', 'github.com/acme/docs'], () =>
    Promise.reject(new UsageError('The local cache holds nothing for github.com/acme/docs')),
  );

  expect(outcome).toMatchObject({
    code: 1,
    stdout: '',
    stderr: 'error: The local cache holds nothing for github.com/acme/docs\n',
  });
});

test('cacheClearWithARepositoryNotWrittenAsHostOwnerAndNameIsAUsageError', async () => {
  const outcome = await clear(['--repo', 'team/web'], () => Promise.reject(new Error('not used')));

  expect(outcome).toEqual({
    code: 1,
    stdout: '',
    stderr: 'error: Invalid repository "team/web". Use host/owner/name, such as github.com/acme/api\n',
    cleared: [],
  });
});
