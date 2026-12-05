import { fileURLToPath } from 'node:url';
import {
  CachingPullRequestSource,
  InMemoryCache,
  explainPullRequest,
  exportFormerHistory,
  queryDashboard,
  queryMetric,
  queryPullRequestCount,
  type ExportStore,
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
  now(): Date;
}

export type DashboardStart = Pick<ServeRequest, 'repos' | 'workSchedule' | 'migration'>;

function cachingSource(source: PullRequestSource): CachingPullRequestSource {
  return new CachingPullRequestSource(source, new InMemoryCache());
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
    query: async ({ repos, workSchedule, ...query }, onProgress) =>
      queryDashboard(
        portsFor(selection.requested(repos)),
        { family: 'pr', ...query, ...scheduleOf(workSchedule) },
        now(),
        onProgress,
      ),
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
  return loadDashboard(adapters, cachingSource(adapters.pullRequests), start);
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

export function composeRunners(adapters: Adapters): Runners {
  const { repositories, now } = adapters;
  const pullRequests = cachingSource(adapters.pullRequests);
  const portsFor = (repos: string[] | undefined): MetricPorts => ({
    pullRequests,
    repositories: locatedRepositories(repositories, repos),
  });
  return {
    metric: async ({ repos, migration, ...request }) =>
      queryMetric({ ...portsFor(repos), ...(await migrationPorts(adapters, migration)) }, request, now()),
    explain: ({ repos, ...request }) => explainPullRequest(portsFor(repos), request),
    exportHistory: async ({ repos, migration, force }, report) => {
      const ports = {
        ...portsFor(repos),
        pullRequests: adapters.pullRequests,
        ...(await migrationPorts(adapters, migration)),
      };
      return exportFormerHistory(ports, { force }, now(), report);
    },
    serve: async ({ port, open, ...start }) => {
      const { url } = await startDashboard(await loadDashboard(adapters, pullRequests, start), port);
      if (open) openBrowser(url);
      return url;
    },
  };
}
