import { test as base } from '@playwright/test';
import type { FetchedPullRequest, RepositoryRef } from '../packages/pull-requests/src/domain/index.js';
import { startInMemoryDashboard, type InMemoryDashboard } from './in-memory-dashboard.js';

export const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };

export interface DashboardData {
  setPullRequests(pullRequests: FetchedPullRequest[]): Promise<void>;
  failWith(error: Error | null): void;
  holdCurrentMonth(): () => void;
  fetches(): number;
}

interface WorkerFixtures {
  dashboard: InMemoryDashboard;
}

interface TestFixtures {
  data: DashboardData;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  dashboard: [
    // eslint-disable-next-line no-empty-pattern -- Playwright requires object destructuring for fixture dependencies
    async ({}, use) => {
      const dashboard = await startInMemoryDashboard([repository]);
      await use(dashboard);
      await dashboard.close();
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ dashboard }, use) => {
    await use(dashboard.url);
  },
  data: async ({ dashboard }, use) => {
    const setPullRequests = async (pullRequests: FetchedPullRequest[]): Promise<void> => {
      dashboard.source.set(repository, pullRequests);
      await dashboard.refresh();
    };
    await setPullRequests([]);
    const failWith = (error: Error | null): void => dashboard.source.failWith(error);
    const releases: (() => void)[] = [];
    const holdCurrentMonth = (): (() => void) => {
      const release = dashboard.source.holdMonth(repository, new Date().toISOString().slice(0, 7));
      releases.push(release);
      return release;
    };
    await use({ setPullRequests, failWith, holdCurrentMonth, fetches: () => dashboard.source.fetches });
    releases.forEach((release) => release());
    failWith(null);
    await dashboard.sprint.reset();
    await dashboard.agentList.reset();
  },
});

export { expect } from '@playwright/test';
