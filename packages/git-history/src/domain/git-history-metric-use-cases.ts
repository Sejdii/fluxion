import type { AgentListSetting } from '@fluxion/people';
import { withSprint, type PublicHolidays, type SprintSetting } from '@fluxion/insight';
import type { RepositoryLocator } from '@fluxion/workspace';
import { queryGitMetric, type GitMetricRequest } from '#src/domain/git-metric-query.ts';
import type { GitHistorySource } from '#src/domain/git-history-source.ts';
import { gitRepositoriesOf } from '#src/domain/git-repositories.ts';
import type { GitMetricResult } from '#src/domain/metrics/git-result.ts';

export interface GitHistoryMetricQuery extends GitMetricRequest {
  family: string;
  repos?: string[];
}

export interface GitHistoryMetricUseCases {
  query(query: GitHistoryMetricQuery): Promise<GitMetricResult>;
}

export interface GitHistoryMetricUseCasePorts {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: AgentListSetting;
  sprint: SprintSetting;
  publicHolidays: PublicHolidays;
  now(): Date;
}

export function createGitHistoryMetricUseCases(ports: GitHistoryMetricUseCasePorts): GitHistoryMetricUseCases {
  const { repositories: locator, gitHistory, agentList, publicHolidays } = ports;
  return {
    query: async ({ repos, ...queried }) => {
      const request = await withSprint(ports.sprint, queried);
      const repositories = gitRepositoriesOf(locator, () => locator.locate(repos));
      return queryGitMetric({ history: gitHistory, repositories, agentList, publicHolidays }, request, ports.now());
    },
  };
}
