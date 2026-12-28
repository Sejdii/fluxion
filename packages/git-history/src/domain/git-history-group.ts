import type { AgentListSetting } from '@fluxion/people';
import type { GroupListing, MetricGroup, PublicHolidays } from '@fluxion/insight';
import { queryGitDashboard } from '#src/domain/git-dashboard-query.ts';
import { gitMetrics } from '#src/domain/metrics/definitions/git.ts';
import { gitProblemText } from '#src/domain/metrics/lines-changed.ts';
import { selectRepositories, type RepositoryLocator } from '@fluxion/workspace';
import type { GitHistorySource } from '#src/domain/git-history-source.ts';
import { gitRepositoriesOf } from '#src/domain/git-repositories.ts';

export interface GitHistoryGroupPorts {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: Pick<AgentListSetting, 'get'>;
  publicHolidays: PublicHolidays;
  now(): Date;
  start?: { repos?: string[] };
}

const listing: GroupListing = {
  id: 'git',
  label: 'Git history',
  description: 'Lines changed and commits on the default branch, read from local git history without gh.',
  noun: 'commits',
  loadingMessages: () => ['Reading git history…', 'Adding up lines…', 'Building charts…'],
  metrics: () => [...gitMetrics],
  chartCount: () => gitMetrics.length,
};

export function createGitHistoryGroup(ports: GitHistoryGroupPorts): MetricGroup {
  const { gitHistory, repositories: locator, agentList, publicHolidays } = ports;
  const selection = selectRepositories(locator, ports.start?.repos);
  return {
    listing,
    unavailableReason: async ({ path, name }) => {
      const problem = await gitHistory.problemWith(locator.resolve(path));
      return problem ? gitProblemText(name, problem) : undefined;
    },
    read: async ({ repos, ...request }) => {
      selection.check(repos);
      const repositories = gitRepositoriesOf(locator, () => selection.optionsOf(repos));
      return queryGitDashboard({ history: gitHistory, repositories, agentList, publicHolidays }, request, ports.now());
    },
    recheckAvailability: () => undefined,
    refresh: () => Promise.resolve(),
  };
}
