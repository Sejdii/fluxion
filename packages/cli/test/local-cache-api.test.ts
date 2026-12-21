import { expect, test } from 'vitest';
import type { LocalCacheCoverage, LocalCacheStorage } from '@fluxion/core';
import {
  createDashboardApp,
  type DashboardQuery,
  type DashboardUseCase,
  type LocalCacheUseCase,
} from '../src/http/dashboard-app.js';
import { unusedSprint } from './unused-runners.js';

const coverage: LocalCacheCoverage = {
  months: ['2026-04'],
  inProgress: '2026-05',
  repositories: [{ repository: 'github.com/acme/app', months: ['2026-04'], cached: ['2026-04'] }],
};

const storage: LocalCacheStorage = {
  autoSave: false,
  bytes: 2048,
  months: 1,
  repositories: [
    {
      repository: { host: 'github.com', owner: 'acme', name: 'app' },
      months: 1,
      cachedMonths: [{ month: '2026-04', bytes: 2048, outdated: false }],
      bytes: 2048,
      outdatedMonths: 0,
      former: false,
    },
  ],
};
const emptyStorage: LocalCacheStorage = { autoSave: false, bytes: 0, months: 0, repositories: [] };

function jobsSettled(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function storageStub(deleted: string[]): Pick<LocalCacheUseCase, 'storage' | 'deleteRepository' | 'deleteAll'> {
  return {
    storage: () => Promise.resolve(storage),
    deleteRepository: ({ host, owner, name }) => {
      deleted.push(`${host}/${owner}/${name}`);
      return Promise.resolve(emptyStorage);
    },
    deleteAll: () => {
      deleted.push('all');
      return Promise.resolve(emptyStorage);
    },
  };
}

function harness({ saving = Promise.resolve(coverage), quickAnswerMs = 1000 } = {}) {
  const state = { autoSave: false, saved: [] as DashboardQuery[], deleted: [] as string[] };
  const localCache: LocalCacheUseCase = {
    status: () => Promise.resolve({ autoSave: state.autoSave, bytes: 2048 }),
    ...storageStub(state.deleted),
    turnAutoSave: (on) => {
      state.autoSave = on;
      return localCache.status();
    },
    saveRange: (query) => {
      state.saved.push(query);
      return saving;
    },
  };
  const useCase: DashboardUseCase = {
    count: () => Promise.reject(new Error('not used')),
    read: () => Promise.reject(new Error('not used')),
    refresh: () => Promise.resolve(),
    repositories: () => Promise.resolve([]),
    groups: () => Promise.resolve([]),
    timeZone: null,
    sprint: unusedSprint,
    localCache,
  };
  const app = createDashboardApp(useCase, '/srv/web', quickAnswerMs);
  const request = (path: string, init?: RequestInit) => Promise.resolve(app.request(path, init));
  return Object.assign(state, { request });
}

function putAutoSave(body: string): RequestInit {
  return { method: 'PUT', headers: { 'content-type': 'application/json' }, body };
}

test('apiLocalCacheReturnsTheAutoSaveSettingAndTheSizeOnDisk', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache');

  expect([response.status, await response.json()]).toEqual([200, { autoSave: false, bytes: 2048 }]);
});

test('apiLocalCacheAutoSaveTurnsTheSettingOnAndReturnsTheNewState', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache/auto-save', putAutoSave('{"on":true}'));

  expect([response.status, await response.json(), api.autoSave]).toEqual([200, { autoSave: true, bytes: 2048 }, true]);
});

test('apiLocalCacheAutoSaveWithoutABooleanIsABadRequest', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache/auto-save', putAutoSave('{"on":"yes"}'));

  expect([response.status, await response.json(), api.autoSave]).toEqual([
    400,
    { error: 'The body must be {"on": true} or {"on": false}' },
    false,
  ]);
});

test('apiLocalCacheJobsSavesTheRangeOfTheDashboardQueryAndAnswersItsCoverage', async () => {
  const api = harness();

  const response = await api.request(
    '/api/local-cache/jobs?repos=app&since=2026-01-01&until=2026-05-20&period=weekly',
    { method: 'POST' },
  );

  expect([response.status, await response.json(), api.saved]).toEqual([
    200,
    coverage,
    [{ period: 'weekly', since: '2026-01-01', until: '2026-05-20', repos: ['app'] }],
  ]);
});

test('aSlowSaveIsAcceptedAsAJobThatIsPolledUntilItAnswersTheCoverage', async () => {
  let finish!: (value: LocalCacheCoverage) => void;
  const api = harness({ saving: new Promise((resolve) => (finish = resolve)), quickAnswerMs: 0 });

  const started = await api.request('/api/local-cache/jobs?period=monthly', { method: 'POST' });
  const { jobId } = (await started.json()) as { jobId: string };
  finish(coverage);
  await jobsSettled();
  const polled = await api.request(`/api/local-cache/jobs/${jobId}`);

  expect([started.status, polled.status, await polled.json()]).toEqual([202, 200, coverage]);
});

test('anUnknownSaveJobIsNotFound', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache/jobs/nope');

  expect([response.status, await response.json()]).toEqual([404, { error: 'Unknown save job' }]);
});

test('apiLocalCacheStorageReturnsTheSizeAndTheMonthsPerRepository', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache/storage');

  expect([response.status, await response.json()]).toEqual([200, storage]);
});

test('apiLocalCacheRepositoriesDeleteRemovesOneRepositoryAndReturnsTheStorage', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache/repositories?name=github.com/acme/app', { method: 'DELETE' });

  expect([response.status, await response.json(), api.deleted]).toEqual([200, emptyStorage, ['github.com/acme/app']]);
});

test('apiLocalCacheRepositoriesDeleteWithoutAValidNameIsABadRequestAndDeletesNothing', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache/repositories?name=app', { method: 'DELETE' });

  expect([response.status, await response.json(), api.deleted]).toEqual([
    400,
    { error: 'Invalid repository "app". Use host/owner/name' },
    [],
  ]);
});

test('apiLocalCacheDeleteRemovesEverythingAndReturnsTheEmptyStorage', async () => {
  const api = harness();

  const response = await api.request('/api/local-cache', { method: 'DELETE' });

  expect([response.status, await response.json(), api.deleted]).toEqual([200, emptyStorage, ['all']]);
});
