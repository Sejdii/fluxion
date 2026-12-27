import type { AgentListSetting } from '../agent-list.js';
import type { WorkSchedule, SprintSetting } from '@fluxion/insight';
import { explainPullRequest, type Explanation } from '../features/explain/explain-pull-request.js';
import { queryMetric } from '../features/query-metric/query-metric.js';
import type { MetricPorts } from '../metric-ports.js';
import type { RepositoryLocator } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '../source/repository-identifier.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { withSprint, type MetricQueries } from './metric-query.js';
import { locatedRepositories, migrationPorts, type MigrationSources } from './repository-selection.js';

export interface ExplainQuery {
  number: number;
  workSchedule?: WorkSchedule;
  repos?: string[];
}

export interface PullRequestMetricUseCases extends MetricQueries {
  explain(query: ExplainQuery): Promise<Explanation>;
}

export interface PullRequestMetricUseCasePorts extends MigrationSources {
  pullRequests: PullRequestSource;
  repositories: RepositoryLocator & RepositoryIdentifier;
  agentList: AgentListSetting;
  sprint: SprintSetting;
  now(): Date;
}

function metricPortsOf(ports: PullRequestMetricUseCasePorts, repos: string[] | undefined): MetricPorts {
  return {
    pullRequests: ports.pullRequests,
    repositories: locatedRepositories(ports.repositories, repos),
    agentList: ports.agentList,
  };
}

export function createPullRequestMetricUseCases(ports: PullRequestMetricUseCasePorts): PullRequestMetricUseCases {
  return {
    query: async ({ repos, migration, ...queried }) => {
      const request = await withSprint(ports.sprint, queried);
      const metricPorts = { ...metricPortsOf(ports, repos), ...(await migrationPorts(ports, migration)) };
      return queryMetric(metricPorts, request, ports.now());
    },
    explain: ({ repos, ...request }) => explainPullRequest(metricPortsOf(ports, repos), request),
  };
}
