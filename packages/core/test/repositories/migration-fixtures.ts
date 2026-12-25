import {
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type MetricRequest,
  type Migration,
  type PullRequestActivity,
  type RepositoryRef,
} from '../../src/index.js';
import { queryMetric } from '../../src/features/query-metric/query-metric.js';

export const web: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'web' };
export const api: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'api' };
export const oldWeb: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };
export const now = new Date('2026-06-20T10:00:00Z');

export const hostWide: Migration = {
  host: 'new.ghe.com',
  from: '2026-03-10',
  former: [{ host: 'old.example.com', until: '2026-03-07' }],
};

export function mergedOn(...dates: string[]): PullRequestActivity[] {
  return dates.map((date, number) => ({
    number,
    author: { login: 'ann', isBot: false },
    createdAt: '2025-01-01T00:00:00Z',
    mergedAt: `${date}T10:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  }));
}

export function sourceWith(...repositories: [RepositoryRef, PullRequestActivity[]][]): InMemoryPullRequestSource {
  const source = new InMemoryPullRequestSource();
  repositories.forEach(([repository, pullRequests]) => source.set(repository, pullRequests));
  return source;
}

export function mergedPerPeriod(
  source: InMemoryPullRequestSource,
  migrations: Migration[],
  overrides: Partial<MetricRequest> = {},
  repositories: RepositoryRef[] = [web],
) {
  const ports = { pullRequests: source, repositories: new InMemoryRepositoryFinder(...repositories), migrations };
  const request = {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'monthly',
    since: '2026-02-01',
    until: '2026-04-30',
    ...overrides,
  };
  return queryMetric(ports, request, now);
}
