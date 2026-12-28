import { InMemoryAgentListSetting } from '@fluxion/people';
import {
  InMemoryAutoSaveSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
} from '@fluxion/pull-requests';
import { InMemoryDefaultPortSetting } from '@fluxion/workspace';
import { InMemoryHolidayPlaces, InMemoryPublicHolidays, InMemorySprintSetting } from '@fluxion/insight';
import { InMemoryGitHistorySource } from '@fluxion/git-history';
import type { Adapters } from '#src/composition.ts';
import { locatorOf } from '#test/fake-locator.ts';

export function adaptersOver<Overrides extends Partial<Adapters>>(overrides: Overrides): Adapters & Overrides {
  return {
    pullRequests: new InMemoryPullRequestSource(),
    gitHistory: new InMemoryGitHistorySource(),
    repositories: locatorOf('/work', () => []),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    publicHolidays: new InMemoryPublicHolidays(),
    holidayPlaces: new InMemoryHolidayPlaces(),
    now: () => new Date('2026-05-20T10:00:00Z'),
    ...overrides,
  };
}
