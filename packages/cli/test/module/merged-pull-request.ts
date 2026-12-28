import { deletedAccount, type PullRequestActivity, type RepositoryRef } from '@fluxion/pull-requests';

export const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };

export function mergedOn(date: string, number = 1): PullRequestActivity {
  return {
    number,
    author: deletedAccount,
    createdAt: `${date}T09:00:00Z`,
    state: 'merged',
    mergedAt: `${date}T10:00:00Z`,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}
