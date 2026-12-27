import type { AgentListSetting } from '@fluxion/people';
import type { GroupListing, MetricGroup } from '@fluxion/insight';
import { queryGitDashboard } from './git-dashboard-query.js';
import { gitMetrics } from './metrics/definitions/git.js';
import { gitProblemText } from './metrics/lines-changed.js';
import { selectRepositories, type RepositoryLocator } from '@fluxion/workspace';
import type { GitHistorySource } from './git-history-source.js';
import { gitRepositoriesOf } from './git-repositories.js';

export interface GitHistoryGroupPorts {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: Pick<AgentListSetting, 'get'>;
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
  const { gitHistory, repositories: locator, agentList } = ports;
  const selection = selectRepositories(locator, ports.start?.repos);
  return {
    listing,
    unavailableReason: async ({ path, name }) => {
      const problem = await gitHistory.problemWith(locator.resolve(path));
      return problem ? gitProblemText(name, problem) : null;
    },
    read: async ({ repos, ...request }) => {
      selection.check(repos);
      const repositories = gitRepositoriesOf(locator, () => selection.optionsOf(repos));
      return queryGitDashboard({ history: gitHistory, repositories, agentList }, request, ports.now());
    },
    recheckAvailability: () => undefined,
    refresh: () => Promise.resolve(),
  };
}
