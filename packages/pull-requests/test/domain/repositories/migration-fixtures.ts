import {
  Account,
  InMemoryPullRequestSource,
  type Migration,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';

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
    author: new Account('ann', false),
    createdAt: '2025-01-01T00:00:00Z',
    state: 'merged',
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
