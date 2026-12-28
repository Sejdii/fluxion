import {
  createDashboardUseCases,
  InMemoryPublicHolidays,
  InMemorySprintSetting,
  type Repository,
} from '@fluxion/insight';
import { InMemoryAgentListSetting } from '@fluxion/people';
import { IN_MEMORY_WORK_FOLDER, InMemoryRepositoryLocator } from '@fluxion/workspace';
import { createGitHistoryGroup, type InMemoryGitHistorySource } from '#src/domain/index.ts';

export function gitGroup(gitHistory: InMemoryGitHistorySource) {
  const locator = new InMemoryRepositoryLocator(IN_MEMORY_WORK_FOLDER, () => []);
  return createGitHistoryGroup({
    gitHistory,
    repositories: Object.assign(locator, { resolve: (path: string) => path }),
    agentList: new InMemoryAgentListSetting(),
    publicHolidays: new InMemoryPublicHolidays(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  });
}

export function groupAvailability(repositories: Repository[], gitHistory: InMemoryGitHistorySource) {
  const located = () => Promise.resolve(repositories);
  const dashboard = createDashboardUseCases({
    groups: [gitGroup(gitHistory)],
    repositories: { options: located, optionsOf: located },
    sprint: new InMemorySprintSetting(),
  });
  return dashboard.groups({ refresh: false });
}
