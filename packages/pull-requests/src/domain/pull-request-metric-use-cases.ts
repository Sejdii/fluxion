import type { AgentListSetting } from '@fluxion/people';
import { withSprint, type PublicHolidays, type WorkSchedule, type SprintSetting } from '@fluxion/insight';
import { explainPullRequest, type Explanation } from '#src/domain/features/explain/explain-pull-request.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import type { MetricPorts } from '#src/domain/metric-ports.ts';
import type { RepositoryLocator } from '@fluxion/workspace';
import type { RepositoryIdentifier } from '#src/domain/source/repository-identifier.ts';
import type { PullRequestSource } from '#src/domain/source/pull-request-source.ts';
import type { MetricQueries } from '#src/domain/metric-query.ts';
import { locatedRepositories, migrationPorts, type MigrationSources } from '#src/domain/repository-selection.ts';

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
  publicHolidays: PublicHolidays;
  now(): Date;
}

function metricPortsOf(ports: PullRequestMetricUseCasePorts, repos: string[] | undefined): MetricPorts {
  return {
    pullRequests: ports.pullRequests,
    repositories: locatedRepositories(ports.repositories, repos),
    agentList: ports.agentList,
    publicHolidays: ports.publicHolidays,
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
