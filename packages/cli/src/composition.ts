import { fileURLToPath } from 'node:url';
import {
  ANY_FREE_PORT,
  createAgentListUseCases,
  createDashboardPortUseCases,
  createDashboardUseCases,
  createFetchedActivity,
  createHistoryExportUseCases,
  createLocalCacheUseCases,
  createMetricUseCases,
  createSprintUseCases,
  listMetricOptions,
  readStartingValues,
  type CachingPullRequestSource,
  type DashboardUseCasePorts,
  type FetchedActivityPorts,
  type HistoryExportUseCasePorts,
  type LocalCacheUseCasePorts,
  type MetricUseCasePorts,
  type DefaultPortSetting,
  type StartingChoices,
} from '@fluxion/core';
import {
  createDashboardServer,
  type DashboardServer,
  type RunningServer,
  type ServerDependencies,
} from '@fluxion/server';
import { openBrowser } from './open-browser.js';
import type { CliDependencies, RunServe } from './program.js';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));

type UseCasePorts = FetchedActivityPorts &
  HistoryExportUseCasePorts &
  Omit<MetricUseCasePorts, 'pullRequests'> &
  Omit<LocalCacheUseCasePorts, 'fetchedActivity' | 'start'> &
  Omit<DashboardUseCasePorts, 'fetchedActivity' | 'start'>;

export interface Adapters extends UseCasePorts {
  defaultPort: DefaultPortSetting;
}

export async function composeDashboard(
  adapters: Adapters,
  choices: StartingChoices,
  fetchedActivity: CachingPullRequestSource = createFetchedActivity(adapters),
): Promise<ServerDependencies> {
  const ports = { ...adapters, fetchedActivity, start: await readStartingValues(adapters, choices) };
  return {
    dashboard: createDashboardUseCases(ports),
    localCache: createLocalCacheUseCases(ports),
    sprint: createSprintUseCases(adapters),
    agents: createAgentListUseCases(adapters),
  };
}

export type StartDashboard = (dependencies: ServerDependencies, port: number) => Promise<RunningServer>;

export function dashboardServer(dependencies: ServerDependencies, staticRoot = WEB_ROOT): DashboardServer {
  return createDashboardServer(dependencies, { staticRoot, metricOptions: listMetricOptions() });
}

export function startDashboard(dependencies: ServerDependencies, port = ANY_FREE_PORT): Promise<RunningServer> {
  return dashboardServer(dependencies).listen(port);
}

function serveWith(adapters: Adapters, fetched: CachingPullRequestSource, start: StartDashboard): RunServe {
  return async ({ port, open, ...choices }) => {
    const chosen = await createDashboardPortUseCases(adapters).choose(port);
    const { url } = await start(await composeDashboard(adapters, choices, fetched), chosen);
    if (open) openBrowser(url);
    return url;
  };
}

export function composeCli(adapters: Adapters, start: StartDashboard = startDashboard): CliDependencies {
  const fetchedActivity = createFetchedActivity(adapters);
  return {
    metrics: createMetricUseCases({ ...adapters, pullRequests: fetchedActivity }),
    localCache: createLocalCacheUseCases({ ...adapters, fetchedActivity }),
    history: createHistoryExportUseCases(adapters),
    dashboardPort: createDashboardPortUseCases(adapters),
    sprint: createSprintUseCases(adapters),
    agents: createAgentListUseCases(adapters),
    serve: serveWith(adapters, fetchedActivity, start),
  };
}
