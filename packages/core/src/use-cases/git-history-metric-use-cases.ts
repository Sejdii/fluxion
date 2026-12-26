import type { AgentListSetting } from '../agent-list.js';
import { queryGitMetric } from '../features/lines-changed/git-metric-query.js';
import type { RepositoryLocator } from '../repositories/repository-locator.js';
import type { SprintSetting } from '../sprint-setting.js';
import type { GitHistorySource } from '../source/git-history-source.js';
import { gitRepositoriesOf } from './git-repositories.js';
import { withSprint, type MetricQueries } from './metric-query.js';

export interface GitHistoryMetricUseCasePorts {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: AgentListSetting;
  sprint: SprintSetting;
  now(): Date;
}

export function createGitHistoryMetricUseCases(ports: GitHistoryMetricUseCasePorts): MetricQueries {
  const { repositories: locator, gitHistory, agentList } = ports;
  return {
    query: async ({ repos, ...queried }) => {
      const request = await withSprint(ports.sprint, queried);
      const repositories = gitRepositoriesOf(locator, () => locator.locate(repos));
      return queryGitMetric({ history: gitHistory, repositories, agentList }, request, ports.now());
    },
  };
}
