import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  Account,
  deletedAccount,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type Actor,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');
const author: Actor = new Account('ann', false);
const bob: Actor = new Account('bob', false);
const carol: Actor = new Account('carol', false);
const bot: Actor = new Account('ci', true);
const at = '2026-01-05T10:00:00Z';

function pullRequest(overrides: Partial<PullRequestActivity> = {}): PullRequestActivity {
  return {
    number: 1,
    author,
    createdAt: '2026-01-05T08:00:00Z',
    state: 'merged',
    mergedAt: '2026-01-05T18:00:00Z',
    additions: 1,
    deletions: 1,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    ...overrides,
  };
}

async function january(metric: string, statistic: string, ...pullRequests: PullRequestActivity[]) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };
  const request = { family: 'pr', metric, statistic, period: 'monthly', since: '2026-01-01', until: '2026-01-31' };
  return (await queryMetric(ports, request, now)).rows[0];
}

const size = (...prs: PullRequestActivity[]) => january('prSize', 'median', ...prs);
const comments = (...prs: PullRequestActivity[]) => january('comments', 'median', ...prs);
const reviewers = (...prs: PullRequestActivity[]) => january('reviewers', 'median', ...prs);

test('prSizeIsAdditionsPlusDeletions', async () => {
  expect((await size(pullRequest({ additions: 30, deletions: 12 })))?.value).toBe(42);
});

test('prSizeHasMedianAndP90', async () => {
  const prs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 100].map((additions, i) =>
    pullRequest({ number: i, additions, deletions: 0 }),
  );

  expect((await january('prSize', 'median', ...prs))?.value).toBe(5.5);
  expect((await january('prSize', 'p90', ...prs))?.value).toBe(9);
});

test('commentsCountIssueCommentsAndInlineReviewComments', async () => {
  const pr = pullRequest({
    comments: [{ actor: bob, at }],
    reviewComments: [
      { actor: bob, at },
      { actor: carol, at },
    ],
  });

  expect((await comments(pr))?.value).toBe(3);
});

test('commentsCountNonEmptyReviewBodiesOnly', async () => {
  const pr = pullRequest({
    reviews: [
      { actor: bob, at, hasBody: true },
      { actor: carol, at, hasBody: false },
    ],
  });

  expect((await comments(pr))?.value).toBe(1);
});

test('commentsIncludeTheAuthorsReplies', async () => {
  const pr = pullRequest({ comments: [{ actor: author, at }], reviewComments: [{ actor: author, at }] });

  expect((await comments(pr))?.value).toBe(2);
});

test('commentsExcludeBots', async () => {
  const pr = pullRequest({
    comments: [{ actor: bot, at }],
    reviewComments: [{ actor: bot, at }],
    reviews: [{ actor: bot, at, hasBody: true }],
  });

  expect((await comments(pr))?.value).toBe(0);
});

test('commentsFromDeletedAccountsCountAsHuman', async () => {
  expect((await comments(pullRequest({ comments: [{ actor: deletedAccount, at }] })))?.value).toBe(1);
});

test('reviewersAreDistinctHumansWhoRespondedByAnyRoute', async () => {
  const pr = pullRequest({
    comments: [
      { actor: bob, at },
      { actor: bob, at },
    ],
    reviewComments: [{ actor: carol, at }],
    reviews: [{ actor: bob, at, hasBody: false }],
  });

  expect((await reviewers(pr))?.value).toBe(2);
});

test('reviewersExcludeTheAuthor', async () => {
  const pr = pullRequest({
    comments: [
      { actor: author, at },
      { actor: bob, at },
    ],
  });

  expect((await reviewers(pr))?.value).toBe(1);
});

test('reviewersExcludeBots', async () => {
  const pr = pullRequest({ comments: [{ actor: bot, at }], reviews: [{ actor: bot, at, hasBody: false }] });

  expect((await reviewers(pr))?.value).toBe(0);
});

test('anApprovalWithoutBodyMakesAReviewerButNotAComment', async () => {
  const pr = pullRequest({ reviews: [{ actor: bob, at, hasBody: false }] });

  expect((await reviewers(pr))?.value).toBe(1);
  expect((await comments(pr))?.value).toBe(0);
});

test('requestedButSilentPeopleAreNotReviewers', async () => {
  expect((await reviewers(pullRequest()))?.value).toBe(0);
});

test('reviewersHaveP90', async () => {
  const prs = Array.from({ length: 10 }, (_, i) =>
    pullRequest({
      number: i,
      comments: Array.from({ length: i + 1 }, (_, j) => ({ actor: new Account(`u${j}`, false), at })),
    }),
  );

  expect((await january('reviewers', 'p90', ...prs))?.value).toBe(9);
});

test('deletedAccountsCountAsOneReviewer', async () => {
  const pr = pullRequest({
    comments: [
      { actor: deletedAccount, at },
      { actor: deletedAccount, at },
    ],
  });

  expect((await reviewers(pr))?.value).toBe(1);
});
