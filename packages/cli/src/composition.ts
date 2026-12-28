import { fileURLToPath } from 'node:url';
import {
  ANY_FREE_PORT,
  createDashboardPortUseCases,
  type DefaultPortSetting,
  selectRepositories,
} from '@fluxion/workspace';
import { createAgentListUseCases } from '@fluxion/people';
import {
  createDashboardUseCases,
  createHolidayPlaceUseCases,
  createSprintUseCases,
  type DashboardUseCasePorts,
  type HolidayPlaceUseCasePorts,
} from '@fluxion/insight';
import {
  createFetchedActivity,
  createHistoryExportUseCases,
  createLocalCacheUseCases,
  createPullRequestGroup,
  createPullRequestMetricUseCases,
  readStartingValues,
  type CachingPullRequestSource,
  type FetchedActivityPorts,
  type HistoryExportUseCasePorts,
  type LocalCacheUseCasePorts,
  type PullRequestGroupPorts,
  type PullRequestMetricUseCasePorts,
  type StartingChoices,
} from '@fluxion/pull-requests';
import {
  createGitHistoryGroup,
  createGitHistoryMetricUseCases,
  type GitHistoryGroupPorts,
  type GitHistoryMetricUseCasePorts,
} from '@fluxion/git-history';
import {
  createDashboardServer,
  type DashboardServer,
  type RunningServer,
  type ServerDependencies,
} from '@fluxion/server';
import { holidayPlaceRoutes, sprintRoutes } from '@fluxion/insight/http';
import { agentListRoutes } from '@fluxion/people/http';
import { pullRequestRoutes } from '@fluxion/pull-requests/http';
import { openBrowser } from '#src/open-browser.ts';
import type { CliDependencies, RunServe } from '#src/program.ts';

const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));

type UseCasePorts = FetchedActivityPorts &
  HolidayPlaceUseCasePorts &
  HistoryExportUseCasePorts &
  Omit<PullRequestMetricUseCasePorts, 'pullRequests'> &
  GitHistoryMetricUseCasePorts &
  Omit<PullRequestGroupPorts, 'fetchedActivity' | 'start'> &
  Omit<GitHistoryGroupPorts, 'start'> &
  Omit<LocalCacheUseCasePorts, 'fetchedActivity' | 'start'> &
  Omit<DashboardUseCasePorts, 'groups' | 'repositories' | 'start'>;

export interface Adapters extends UseCasePorts {
  defaultPort: DefaultPortSetting;
}

export async function composeDashboard(
  adapters: Adapters,
  choices: StartingChoices,
  fetchedActivity: CachingPullRequestSource = createFetchedActivity(adapters),
): Promise<ServerDependencies> {
  const ports = { ...adapters, fetchedActivity, start: await readStartingValues(adapters, choices) };
  const pullRequests = createPullRequestGroup(ports);
  const groups = [pullRequests, createGitHistoryGroup(ports)];
  const dashboard = createDashboardUseCases({
    ...ports,
    groups,
    repositories: selectRepositories(ports.repositories, ports.start.repos),
  });
  const localCache = createLocalCacheUseCases(ports);
  return {
    dashboard,
    routes: [
      pullRequestRoutes({ dashboard, pullRequests, localCache }),
      agentListRoutes(createAgentListUseCases(adapters)),
      sprintRoutes(createSprintUseCases(adapters), dashboard.timeZone),
      holidayPlaceRoutes(createHolidayPlaceUseCases(adapters)),
    ],
  };
}

export type StartDashboard = (dependencies: ServerDependencies, port: number) => Promise<RunningServer>;

export function dashboardServer(dependencies: ServerDependencies, staticRoot = WEB_ROOT): DashboardServer {
  return createDashboardServer(dependencies, { staticRoot });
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
    metrics: {
      pr: createPullRequestMetricUseCases({ ...adapters, pullRequests: fetchedActivity }),
      git: createGitHistoryMetricUseCases(adapters),
    },
    localCache: createLocalCacheUseCases({ ...adapters, fetchedActivity }),
    history: createHistoryExportUseCases(adapters),
    dashboardPort: createDashboardPortUseCases(adapters),
    sprint: createSprintUseCases(adapters),
    agents: createAgentListUseCases(adapters),
    serve: serveWith(adapters, fetchedActivity, start),
  };
}
