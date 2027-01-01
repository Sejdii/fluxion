import { Account, deletedAccount, type PullRequestActivity, type RepositoryRef } from '@fluxion/pull-requests';

export const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };

export interface Timeline {
  ready: string;
  reviewed?: string;
  merged: string;
}

export function mergedOnTimeline({ ready, reviewed, merged }: Timeline, number = 1): PullRequestActivity {
  const reviewer = new Account('bob', false);
  return {
    number,
    author: deletedAccount,
    createdAt: ready,
    state: 'merged',
    mergedAt: merged,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: reviewed ? [{ actor: reviewer, at: reviewed, hasBody: false }] : [],
  };
}

export function mergedOn(date: string, number = 1): PullRequestActivity {
  return mergedOnTimeline({ ready: `${date}T09:00:00Z`, merged: `${date}T10:00:00Z` }, number);
}
