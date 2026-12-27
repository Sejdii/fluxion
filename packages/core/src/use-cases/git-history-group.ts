import type { AgentListSetting } from '../agent-list.js';
import { queryGitDashboard } from '../features/lines-changed/git-dashboard-query.js';
import type { GroupListing, MetricGroup } from '@fluxion/insight';
import { gitProblemText } from '../metrics/lines-changed.js';
import { metricOptionsFrom } from '../metrics/metric-option.js';
import { chartCountOf, infosOf } from '../metrics/registry.js';
import { selectRepositories, type RepositoryLocator } from '@fluxion/workspace';
import type { GitHistorySource } from '../source/git-history-source.js';
import { gitRepositoriesOf } from './git-repositories.js';
import type { StartingChoices } from './starting-values.js';

export interface GitHistoryGroupPorts {
  gitHistory: GitHistorySource;
  repositories: RepositoryLocator;
  agentList: Pick<AgentListSetting, 'get'>;
  now(): Date;
  start?: Pick<StartingChoices, 'repos'>;
}

const listing: GroupListing = {
  id: 'git',
  label: 'Git history',
  description: 'Lines changed and commits on the default branch, read from local git history without gh.',
  noun: 'commits',
  loadingMessages: () => ['Reading git history…', 'Adding up lines…', 'Building charts…'],
  metrics: () => infosOf('git'),
  chartCount: () => chartCountOf('git'),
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
    read: async ({ repos, options, ...request }) => {
      selection.check(repos);
      const repositories = gitRepositoriesOf(locator, () => selection.optionsOf(repos));
      const query = { ...request, options: metricOptionsFrom(({ name }) => options?.[name]) };
      return queryGitDashboard({ history: gitHistory, repositories, agentList }, query, ports.now());
    },
    recheckAvailability: () => undefined,
    refresh: () => Promise.resolve(),
  };
}
