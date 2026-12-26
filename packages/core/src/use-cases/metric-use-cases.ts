import type { AgentListSetting } from '../agent-list.js';
import type { WorkSchedule } from '../calendar/work-schedule.js';
import { explainPullRequest, type Explanation } from '../features/explain/explain-pull-request.js';
import { queryGitMetric } from '../features/lines-changed/git-metric-query.js';
import { queryMetric, type MetricRequest } from '../features/query-metric/query-metric.js';
import { sprintOfPeriod } from '../features/sprint/sprint-use-cases.js';
import type { MetricPorts } from '../metric-ports.js';
import type { PullRequestMetricResult } from '../metrics/pull-request-result.js';
import type { RepositoryLocator } from '../repositories/repository-locator.js';
import type { SprintSetting } from '../sprint-setting.js';
import type { GitHistorySource } from '../source/git-history-source.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { gitRepositoriesOf } from './git-repositories.js';
import { locatedRepositories, migrationPorts, type MigrationSources } from './repository-selection.js';

export interface MetricQuery extends MetricRequest {
  repos?: string[];
  migration?: string;
}

export interface ExplainQuery {
  number: number;
  workSchedule?: WorkSchedule;
  repos?: string[];
}

export interface MetricUseCases {
  query(query: MetricQuery): Promise<PullRequestMetricResult>;
  explain(query: ExplainQuery): Promise<Explanation>;
}

export interface MetricUseCasePorts extends MigrationSources {
  pullRequests: PullRequestSource;
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: AgentListSetting;
  sprint: SprintSetting;
  now(): Date;
}

function pullRequestPorts(ports: MetricUseCasePorts, repos: string[] | undefined): MetricPorts {
  return {
    pullRequests: ports.pullRequests,
    repositories: locatedRepositories(ports.repositories, repos),
    agentList: ports.agentList,
  };
}

function queryGitHistory(ports: MetricUseCasePorts, repos: string[] | undefined, request: MetricRequest) {
  const { repositories: locator, gitHistory, agentList } = ports;
  const repositories = gitRepositoriesOf(locator, () => locator.locate(repos));
  return queryGitMetric({ history: gitHistory, repositories, agentList }, request, ports.now());
}

async function queryOne(ports: MetricUseCasePorts, { repos, migration, ...queried }: MetricQuery) {
  const sprint = await sprintOfPeriod(ports.sprint, queried.period);
  const request = sprint ? { ...queried, sprint } : queried;
  if (request.family === 'git') return queryGitHistory(ports, repos, request);
  const metricPorts = { ...pullRequestPorts(ports, repos), ...(await migrationPorts(ports, migration)) };
  return queryMetric(metricPorts, request, ports.now());
}

export function createMetricUseCases(ports: MetricUseCasePorts): MetricUseCases {
  return {
    query: (query) => queryOne(ports, query),
    explain: ({ repos, ...request }) => explainPullRequest(pullRequestPorts(ports, repos), request),
  };
}
