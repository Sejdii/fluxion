import { fileURLToPath } from 'node:url';
import {
  autoSaving,
  CachingPullRequestSource,
  clearLocalCache,
  InMemoryCache,
  localCacheStatus,
  explainPullRequest,
  exportFormerHistory,
  queryDashboard,
  queryMetric,
  queryPullRequestCount,
  saveRangeToLocalCache,
  type AutoSaveSetting,
  type DamagedEntries,
  type ExportStore,
  type LocalCache,
  type MetricPorts,
  type Migration,
  type PullRequestSource,
  type RepositoryFinder,
  type WorkSchedule,
} from '@fluxion/core';
import { createDashboardApp, type DashboardUseCase } from './http/dashboard-app.js';
import { openBrowser, startServer, type RunningServer } from './http/serve.js';
import type { Runners, ServeRequest } from './program.js';
import { locatedRepositories, dashboardRepositories, type RepositoryLocator } from './repository-selection.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));
const FREE_PORT = 0;

export interface Adapters {
  pullRequests: PullRequestSource;
  repositories: RepositoryLocator;
  readMigrations(path?: string): Promise<Migration[]>;
  exportStore(migrationPath?: string): ExportStore;
  localCache: LocalCache;
  autoSave: AutoSaveSetting;
  now(): Date;
}

export type DashboardStart = Pick<ServeRequest, 'repos' | 'workSchedule' | 'migration'>;

function cachingSource({ pullRequests, now, localCache, autoSave: setting }: Adapters): CachingPullRequestSource {
  return new CachingPullRequestSource(pullRequests, new InMemoryCache(), now, autoSaving(localCache, setting));
}

function withDamaged<T extends object>(
  result: T,
  pullRequests: CachingPullRequestSource,
): T & { damaged?: DamagedEntries[] } {
  const damaged = pullRequests.takeDamagedEntries();
  return damaged.length === 0 ? result : { ...result, damaged };
}

function scheduleFor(
  start: DashboardStart,
  requested: WorkSchedule | null | undefined,
): { workSchedule?: WorkSchedule } {
  const schedule = requested === undefined ? start.workSchedule : requested;
  return schedule ? { workSchedule: schedule } : {};
}

function dashboardUseCase(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: DashboardStart,
  migrations: Migration[],
): DashboardUseCase {
  const { now } = adapters;
  const selection = dashboardRepositories(adapters.repositories, start.repos);
  const portsFor = (repositories: RepositoryFinder): MetricPorts => ({
    pullRequests,
    repositories,
    migrations,
    exports: adapters.exportStore(start.migration),
  });
  const scheduleOf = (requested: WorkSchedule | null | undefined) => scheduleFor(start, requested);
  return {
    timeZone: start.workSchedule?.timeZone ?? null,
    repositories: selection.options,
    count: async ({ repos, workSchedule, ...query }) =>
      queryPullRequestCount(portsFor(selection.requested(repos)), { ...query, ...scheduleOf(workSchedule) }, now()),
    query: async ({ repos, workSchedule, ...query }, onProgress) => {
      const request = { family: 'pr', ...query, ...scheduleOf(workSchedule) };
      const dashboard = await queryDashboard(portsFor(selection.requested(repos)), request, now(), onProgress);
      return withDamaged(dashboard, pullRequests);
    },
    refresh: () => pullRequests.clear(),
  };
}

async function loadDashboard(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: DashboardStart,
): Promise<DashboardUseCase> {
  return dashboardUseCase(adapters, pullRequests, start, await adapters.readMigrations(start.migration));
}

export function composeDashboard(adapters: Adapters, start: DashboardStart): Promise<DashboardUseCase> {
  return loadDashboard(adapters, cachingSource(adapters), start);
}

export function startDashboard(dashboard: DashboardUseCase, port = FREE_PORT): Promise<RunningServer> {
  return startServer(createDashboardApp(dashboard, WEB_ROOT), port);
}

async function migrationPorts(
  adapters: Adapters,
  migration: string | undefined,
): Promise<{ migrations: Migration[]; exports: ExportStore }> {
  return { migrations: await adapters.readMigrations(migration), exports: adapters.exportStore(migration) };
}

async function hostPorts(adapters: Adapters, repos: string[] | undefined, migration: string | undefined) {
  return {
    pullRequests: adapters.pullRequests,
    repositories: locatedRepositories(adapters.repositories, repos),
    ...(await migrationPorts(adapters, migration)),
  };
}

export function composeRunners(adapters: Adapters): Runners {
  const { repositories, now } = adapters;
  const pullRequests = cachingSource(adapters);
  const portsFor = (repos: string[] | undefined): MetricPorts => ({
    pullRequests,
    repositories: locatedRepositories(repositories, repos),
  });
  return {
    metric: async ({ repos, migration, ...request }) => {
      const ports = { ...portsFor(repos), ...(await migrationPorts(adapters, migration)) };
      return withDamaged(await queryMetric(ports, request, now()), pullRequests);
    },
    explain: ({ repos, ...request }) => explainPullRequest(portsFor(repos), request),
    exportHistory: async ({ repos, migration, force }, report) =>
      exportFormerHistory(await hostPorts(adapters, repos, migration), { force }, now(), report),
    saveToLocalCache: async ({ repos, migration, since, until, force }, report) => {
      const ports = { ...(await hostPorts(adapters, repos, migration)), localCache: adapters.localCache };
      return saveRangeToLocalCache(ports, { since, until, force }, now(), report);
    },
    localCacheStatus: () => localCacheStatus(adapters.localCache),
    clearLocalCache: (repository) => clearLocalCache(adapters.localCache, repository),
    turnAutoSave: (on) => adapters.autoSave.turn(on),
    serve: async ({ port, open, ...start }) => {
      const { url } = await startDashboard(await loadDashboard(adapters, pullRequests, start), port);
      if (open) openBrowser(url);
      return url;
    },
  };
}
