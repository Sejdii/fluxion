import { fileURLToPath } from 'node:url';
import {
  ANY_FREE_PORT,
  autoSaving,
  createDashboardPortUseCases,
  CachingPullRequestSource,
  clearLocalCache,
  createSprintUseCases,
  createAgentListUseCases,
  InMemoryCache,
  localCacheStatus,
  overrideWorkSchedule,
  explainPullRequest,
  exportFormerHistory,
  groupAvailability,
  groupOf,
  listMetricOptions,
  queryLocalCacheCoverage,
  queryMetric,
  queryPullRequestCount,
  sprintOfPeriod,
  saveRangeToLocalCache,
  type AutoSaveSetting,
  type DefaultPortSetting,
  type DashboardRequest,
  type ExportStore,
  type GitHistorySource,
  type GroupPorts,
  type GithubAccess,
  type LocalCache,
  type MetricPorts,
  type Migration,
  type PullRequestSource,
  type Sprint,
  type SprintSetting,
  UsageError,
  type AgentListSetting,
  type WorkSchedule,
} from '@fluxion/core';
import {
  createDashboardServer,
  type DashboardQuery,
  type DashboardServer,
  type DashboardUseCase,
  type GroupsQuery,
  type LocalCacheUseCase,
  type RunningServer,
} from '@fluxion/server';
import { groupPortsContextOf, groupPortsOf, requestedOf, type GroupPortsContext } from './group-ports.js';
import { sessionCached } from './session-cached.js';
import { gitMetric, gitProblems } from './git-history.js';
import { openBrowser } from './open-browser.js';
import type { Runners, ServeRequest } from './program.js';
import { locatedRepositories, dashboardRepositories, type RepositoryLocator } from './repository-selection.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));

export interface Adapters {
  pullRequests: PullRequestSource;
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  githubAccess(): Promise<GithubAccess>;
  readMigrations(path?: string): Promise<Migration[]>;
  exportStore(migrationPath?: string): ExportStore;
  localCache: LocalCache;
  autoSave: AutoSaveSetting;
  defaultPort: DefaultPortSetting;
  sprint: SprintSetting;
  agentList: AgentListSetting;
  now(): Date;
}

export type DashboardStart = Pick<ServeRequest, 'repos' | 'workSchedule' | 'migration'>;

function cachingSource({ pullRequests, now, localCache, autoSave: setting }: Adapters): CachingPullRequestSource {
  return new CachingPullRequestSource(pullRequests, new InMemoryCache(), now, autoSaving(localCache, setting));
}

function scheduleFor(
  start: DashboardStart,
  requested: WorkSchedule | null | undefined,
): { workSchedule?: WorkSchedule } {
  const workSchedule = overrideWorkSchedule(start.workSchedule, requested);
  return workSchedule ? { workSchedule } : {};
}

interface DashboardRequests {
  selection: ReturnType<typeof dashboardRepositories>;
  portsOf(repos: string[] | undefined): GroupPorts;
  scheduleOf(requested: WorkSchedule | null | undefined): { workSchedule?: WorkSchedule };
  requestOf(query: DashboardQuery): Promise<{ ports: GroupPorts; request: DashboardRequest }>;
  sprintFor(period: string): Promise<{ sprint?: Sprint }>;
}

function dashboardRequests(adapters: Adapters, context: GroupPortsContext, start: DashboardStart): DashboardRequests {
  const selection = dashboardRepositories(adapters.repositories, start.repos);
  const portsOf = (repos: string[] | undefined) => groupPortsOf(context, requestedOf(selection, repos));
  const scheduleOf = (requested: WorkSchedule | null | undefined) => scheduleFor(start, requested);
  const sprintFor = async (period: string) => {
    const sprint = await sprintOfPeriod(adapters.sprint, period);
    return sprint ? { sprint } : {};
  };
  const requestOf = async ({ repos, workSchedule, ...query }: DashboardQuery) => ({
    ports: portsOf(repos),
    request: { family: 'pr' as const, ...query, ...scheduleOf(workSchedule), ...(await sprintFor(query.period)) },
  });
  return { selection, portsOf, scheduleOf, requestOf, sprintFor };
}

type StorageUseCase = Pick<LocalCacheUseCase, 'storage' | 'deleteRepository' | 'deleteAll'>;

function storageUseCase({ localCache, autoSave }: Adapters): StorageUseCase {
  const storage = async () => ({ ...(await localCacheStatus(localCache)), autoSave: await autoSave.isOn() });
  return {
    storage,
    deleteRepository: async (repository) => {
      await clearLocalCache(localCache, repository);
      return storage();
    },
    deleteAll: async () => {
      await clearLocalCache(localCache);
      return storage();
    },
  };
}

function localCacheUseCase(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  { requestOf }: DashboardRequests,
): LocalCacheUseCase {
  const { now } = adapters;
  const status = async () => ({
    autoSave: await adapters.autoSave.isOn(),
    bytes: (await localCacheStatus(adapters.localCache)).bytes,
  });
  return {
    ...storageUseCase(adapters),
    status,
    turnAutoSave: async (on) => {
      await adapters.autoSave.turn(on);
      if (on) await pullRequests.saveFetchedMonths();
      return status();
    },
    saveRange: async (query) => {
      const { ports, request } = await requestOf(query);
      const { since, until, workSchedule } = request;
      await saveRangeToLocalCache(
        { ...ports, localCache: adapters.localCache },
        { since, until, timeZone: workSchedule?.timeZone },
        now(),
      );
      return queryLocalCacheCoverage(ports, request, now());
    },
  };
}

function groupsOf(
  adapters: Adapters,
  { selection }: DashboardRequests,
  github: ReturnType<typeof sessionCached<GithubAccess>>,
): DashboardUseCase['groups'] {
  return async ({ repos, refresh }: GroupsQuery) => {
    if (refresh) github.clear();
    return groupAvailability(await selection.optionsOf(repos), github.get, gitProblems(adapters));
  };
}

function readOf({ portsOf, scheduleOf, sprintFor }: DashboardRequests): DashboardUseCase['read'] {
  return async (groupId, { repos, workSchedule, ...query }, onProgress) => {
    const group = groupOf(groupId);
    if (!group) throw new UsageError(`Unknown metric group "${groupId}"`);
    const request = { ...query, ...scheduleOf(workSchedule), ...(await sprintFor(query.period)) };
    return group.read(request, portsOf(repos), onProgress);
  };
}

function dashboardUseCase(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: DashboardStart,
  migrations: Migration[],
): DashboardUseCase {
  const { now } = adapters;
  const context = groupPortsContextOf(adapters, pullRequests, start.migration, migrations);
  const requests = dashboardRequests(adapters, context, start);
  const github = sessionCached(adapters.githubAccess);
  const { selection, portsOf, scheduleOf } = requests;
  return {
    localCache: localCacheUseCase(adapters, pullRequests, requests),
    timeZone: start.workSchedule?.timeZone ?? null,
    sprint: createSprintUseCases(adapters),
    agents: createAgentListUseCases(adapters),
    repositories: selection.options,
    count: async ({ repos, workSchedule, ...query }) =>
      queryPullRequestCount(portsOf(repos), { ...query, ...scheduleOf(workSchedule) }, now()),
    read: readOf(requests),
    groups: groupsOf(adapters, requests, github),
    refresh: () => {
      github.clear();
      return pullRequests.clear();
    },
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

export type StartDashboard = (dashboard: DashboardUseCase, port: number) => Promise<RunningServer>;

export function dashboardServer(dashboard: DashboardUseCase, staticRoot = WEB_ROOT): DashboardServer {
  return createDashboardServer(dashboard, { staticRoot, metricOptions: listMetricOptions() });
}

export function startDashboard(dashboard: DashboardUseCase, port = ANY_FREE_PORT): Promise<RunningServer> {
  return dashboardServer(dashboard).listen(port);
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

function serveRunner(
  adapters: Adapters,
  pullRequests: CachingPullRequestSource,
  start: StartDashboard,
): Runners['serve'] {
  return async ({ port, open, ...startOptions }) => {
    const chosen = await createDashboardPortUseCases(adapters).choose(port);
    const { url } = await start(await loadDashboard(adapters, pullRequests, startOptions), chosen);
    if (open) openBrowser(url);
    return url;
  };
}

function settingUseCases(adapters: Adapters) {
  return {
    dashboardPort: createDashboardPortUseCases(adapters),
    sprint: createSprintUseCases(adapters),
    agents: createAgentListUseCases(adapters),
  };
}

export function composeRunners(adapters: Adapters, start: StartDashboard = startDashboard): Runners {
  const { repositories, now } = adapters;
  const pullRequests = cachingSource(adapters);
  const portsFor = (repos: string[] | undefined): MetricPorts => ({
    pullRequests,
    repositories: locatedRepositories(repositories, repos),
    agentList: adapters.agentList,
  });
  return {
    metric: async ({ repos, migration, ...queried }) => {
      const sprint = await sprintOfPeriod(adapters.sprint, queried.period);
      const request = sprint ? { ...queried, sprint } : queried;
      if (request.family === 'git') return gitMetric(adapters, repos, request);
      const ports = { ...portsFor(repos), ...(await migrationPorts(adapters, migration)) };
      return queryMetric(ports, request, now());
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
    ...settingUseCases(adapters),
    serve: serveRunner(adapters, pullRequests, start),
  };
}
