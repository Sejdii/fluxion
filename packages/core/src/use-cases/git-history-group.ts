import type { AgentListSetting } from '../agent-list.js';
import { queryGitDashboard } from '../features/lines-changed/git-dashboard-query.js';
import type { GroupListing, MetricGroup } from '../metric-groups.js';
import { gitProblemText } from '../metrics/lines-changed.js';
import { chartCountOf, infosOf } from '../metrics/registry.js';
import type { RepositoryLocator } from '../repositories/repository-locator.js';
import type { GitHistorySource } from '../source/git-history-source.js';
import { gitRepositoriesOf } from './git-repositories.js';
import { selectRepositories } from './repository-selection.js';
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
    read: async ({ repos, ...request }) => {
      selection.check(repos);
      const repositories = gitRepositoriesOf(locator, () => selection.optionsOf(repos));
      return queryGitDashboard({ history: gitHistory, repositories, agentList }, request, ports.now());
    },
    recheckAvailability: () => undefined,
    refresh: () => Promise.resolve(),
  };
}
