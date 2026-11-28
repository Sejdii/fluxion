import { fileURLToPath } from 'node:url';
import {
  CachingPullRequestSource,
  InMemoryCache,
  explainPullRequest,
  queryDashboard,
  queryMetric,
  queryPullRequestCount,
  type MetricPorts,
  type Migration,
  type PullRequestSource,
  type RepositoryFinder,
} from '@fluxion/core';
import { createDashboardApp, type DashboardUseCase } from './http/dashboard-app.js';
import { openBrowser, startServer, type RunningServer } from './http/serve.js';
import type { Runners, ServeRequest } from './program.js';
import { commandLineRepositories, dashboardRepositories, type RepositoryLocation } from './repository-selection.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));
const FREE_PORT = 0;

export interface Adapters {
  pullRequests: PullRequestSource;
  repositories: RepositoryLocation;
  readMigrations(path?: string): Promise<Migration[]>;
  now(): Date;
}

export type DashboardStart = Pick<ServeRequest, 'repos' | 'workSchedule' | 'migration'>;

function cachingSource(source: PullRequestSource): CachingPullRequestSource {
  return new CachingPullRequestSource(source, new InMemoryCache());
}

function dashboardUseCase(adapters: Adapters, pullRequests: CachingPullRequestSource, start: DashboardStart, migrations: Migration[]): DashboardUseCase {
  const { now } = adapters;
  const selection = dashboardRepositories(adapters.repositories, start.repos);
  const portsFor = (repositories: RepositoryFinder): MetricPorts => ({ pullRequests, repositories, migrations });
  return {
    repositories: selection.options,
    count: async ({ repos, ...query }) => queryPullRequestCount(portsFor(selection.requested(repos)), query, now()),
    query: async ({ repos, workSchedule, ...query }, onProgress) => {
      const schedule = workSchedule === undefined ? start.workSchedule : workSchedule;
      return queryDashboard(portsFor(selection.requested(repos)), { family: 'pr', ...query, ...(schedule ? { workSchedule: schedule } : {}) }, now(), onProgress);
    },
    refresh: () => pullRequests.clear(),
  };
}

async function startedDashboard(adapters: Adapters, pullRequests: CachingPullRequestSource, start: DashboardStart): Promise<DashboardUseCase> {
  return dashboardUseCase(adapters, pullRequests, start, await adapters.readMigrations(start.migration));
}

export function composeDashboard(adapters: Adapters, start: DashboardStart): Promise<DashboardUseCase> {
  return startedDashboard(adapters, cachingSource(adapters.pullRequests), start);
}

export function startDashboard(dashboard: DashboardUseCase, port = FREE_PORT): Promise<RunningServer> {
  return startServer(createDashboardApp(dashboard, WEB_ROOT), port);
}

export function composeRunners(adapters: Adapters): Runners {
  const { repositories, readMigrations, now } = adapters;
  const pullRequests = cachingSource(adapters.pullRequests);
  const portsFor = (repos: string[] | undefined): MetricPorts => ({ pullRequests, repositories: commandLineRepositories(repositories, repos) });
  return {
    metric: async ({ repos, migration, ...request }) => queryMetric({ ...portsFor(repos), migrations: await readMigrations(migration) }, request, now()),
    explain: ({ repos, ...request }) => explainPullRequest(portsFor(repos), request),
    serve: async ({ port, open, ...start }) => {
      const { url } = await startDashboard(await startedDashboard(adapters, pullRequests, start), port);
      if (open) openBrowser(url);
      return url;
    },
  };
}
