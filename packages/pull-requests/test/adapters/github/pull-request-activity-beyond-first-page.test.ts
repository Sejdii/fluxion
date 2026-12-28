import type { DateRange } from '@fluxion/insight';
import { deletedAccount, type RepositoryRef } from '#src/domain/index.ts';
import { expect, test } from 'vitest';
import { GitHubPullRequestSource } from '#src/adapters/index.ts';
import { githubAnswering } from '#test/adapters/github/fake-github-api.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'team', name: 'web' };
const range: DateRange = { since: '2026-03-01', until: '2026-03-31' };
const plenty = { cost: 1, remaining: 5000, resetAt: '2026-03-31T12:00:00Z' };

interface Page<T> {
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: T[];
}

function lastPage<T>(nodes: T[]): Page<T> {
  return { pageInfo: { hasNextPage: false, endCursor: null }, nodes };
}

function pageBefore<T>(cursor: string, nodes: T[]): Page<T> {
  return { pageInfo: { hasNextPage: true, endCursor: cursor }, nodes };
}

function commentAt(at: string) {
  return { createdAt: at, author: { login: 'ana', __typename: 'User' } };
}

function reviewAt(at: string) {
  return { submittedAt: at, body: '', author: { login: 'ben', __typename: 'User' } };
}

function thread(id: string, comments: Page<ReturnType<typeof commentAt>>) {
  return { id, comments };
}

function commit(id: string, authors: Page<ReturnType<typeof author>>) {
  return { commit: { id, authors } };
}

function author(login: string | null, email: string) {
  return { email, user: login === null ? null : { login } };
}

function pullRequestNode(connections: Record<string, unknown> = {}) {
  return {
    id: 'PR_7',
    number: 7,
    createdAt: '2026-03-02T09:00:00Z',
    mergedAt: '2026-03-04T09:00:00Z',
    additions: 1,
    deletions: 1,
    author: { login: 'cy', __typename: 'User' },
    timelineItems: lastPage([]),
    comments: lastPage([]),
    reviews: lastPage([]),
    reviewThreads: lastPage([]),
    commits: lastPage([]),
    ...connections,
  };
}

function searchPage(node: unknown, { rateLimit = plenty, nextCursor = null as string | null } = {}) {
  return {
    rateLimit,
    search: { issueCount: 1, pageInfo: { hasNextPage: nextCursor !== null, endCursor: nextCursor }, nodes: [node] },
  };
}

function followUpPage(field: string, page: Page<unknown>, rateLimit = plenty) {
  return { rateLimit, node: { [field]: page } };
}

interface Answers {
  searchPages?: unknown[];
  pullRequest?: unknown;
  followUps?: Record<string, unknown>;
}

function sourceAnswering({ searchPages = [], pullRequest, followUps = {} }: Answers): GitHubPullRequestSource {
  const searches = [...searchPages];
  const { api } = githubAnswering(({ document, variables }) => {
    if (document.includes('search(')) return searches.shift();
    if (document.includes('pullRequest(number')) return { rateLimit: plenty, repository: { pullRequest } };
    return followUps[`${variables.id} after ${variables.cursor}`];
  });
  return new GitHubPullRequestSource(api);
}

test('aPullRequestWithMoreCommentsThanOnePageCountsAllOfThem', async () => {
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ comments: pageBefore('c1', [commentAt('2026-03-02T10:00:00Z')]) }))],
    followUps: { 'PR_7 after c1': followUpPage('comments', lastPage([commentAt('2026-03-03T10:00:00Z')])) },
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect(pullRequest?.comments.map((comment) => comment.at)).toEqual(['2026-03-02T10:00:00Z', '2026-03-03T10:00:00Z']);
});

test('aPullRequestWithMoreReviewsThanOnePageCountsAllOfThem', async () => {
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ reviews: pageBefore('r1', [reviewAt('2026-03-02T11:00:00Z')]) }))],
    followUps: { 'PR_7 after r1': followUpPage('reviews', lastPage([reviewAt('2026-03-03T11:00:00Z')])) },
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect(pullRequest?.reviews.map((review) => review.at)).toEqual(['2026-03-02T11:00:00Z', '2026-03-03T11:00:00Z']);
});

test('aPullRequestWithMoreDraftEventsThanOnePageKeepsAllOfThem', async () => {
  const converted = { __typename: 'ConvertToDraftEvent', createdAt: '2026-03-02T12:00:00Z' };
  const ready = { __typename: 'ReadyForReviewEvent', createdAt: '2026-03-03T12:00:00Z' };
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ timelineItems: pageBefore('t1', [converted]) }))],
    followUps: { 'PR_7 after t1': followUpPage('timelineItems', lastPage([ready])) },
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect(pullRequest?.draftEvents).toEqual([
    { kind: 'converted_to_draft', at: '2026-03-02T12:00:00Z' },
    { kind: 'ready_for_review', at: '2026-03-03T12:00:00Z' },
  ]);
});

test('aPullRequestWithMoreReviewThreadsThanOnePageCountsTheirReviewComments', async () => {
  const firstThreads = pageBefore('th1', [thread('T_1', lastPage([commentAt('2026-03-02T13:00:00Z')]))]);
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ reviewThreads: firstThreads }))],
    followUps: {
      'PR_7 after th1': followUpPage(
        'reviewThreads',
        lastPage([thread('T_2', lastPage([commentAt('2026-03-03T13:00:00Z')]))]),
      ),
    },
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect(pullRequest?.reviewComments.map((comment) => comment.at)).toEqual([
    '2026-03-02T13:00:00Z',
    '2026-03-03T13:00:00Z',
  ]);
});

test('aReviewThreadWithMoreCommentsThanOnePageCountsAllOfThem', async () => {
  const longThread = thread('T_1', pageBefore('tc1', [commentAt('2026-03-02T14:00:00Z')]));
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ reviewThreads: lastPage([longThread]) }))],
    followUps: { 'T_1 after tc1': followUpPage('comments', lastPage([commentAt('2026-03-03T14:00:00Z')])) },
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect(pullRequest?.reviewComments.map((comment) => comment.at)).toEqual([
    '2026-03-02T14:00:00Z',
    '2026-03-03T14:00:00Z',
  ]);
});

test('aFollowUpPageIsNotFetchedWhenTheRateLimitIsTooLow', async () => {
  const exhausted = { cost: 3, remaining: 2, resetAt: '2026-03-31T12:00:00Z' };
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ comments: pageBefore('c1', []) }), { rateLimit: exhausted })],
    followUps: { 'PR_7 after c1': followUpPage('comments', lastPage([])) },
  });

  await expect(source.mergedPullRequests(repository, range)).rejects.toThrow(
    'GitHub rate limit is too low to fetch the next page (2 remaining). It resets at 2026-03-31T12:00:00Z',
  );
});

test('theNextSearchPageIsNotFetchedWhenFollowUpsUsedUpTheRateLimit', async () => {
  const usedUp = { cost: 1, remaining: 0, resetAt: '2026-03-31T12:00:00Z' };
  const node = pullRequestNode({ comments: pageBefore('c1', []) });
  const source = sourceAnswering({
    searchPages: [searchPage(node, { nextCursor: 's1' }), searchPage(pullRequestNode())],
    followUps: { 'PR_7 after c1': followUpPage('comments', lastPage([]), usedUp) },
  });

  await expect(source.mergedPullRequests(repository, range)).rejects.toThrow('GitHub rate limit is too low');
});

test('aSinglePullRequestReadsEveryPageOfItsComments', async () => {
  const source = sourceAnswering({
    pullRequest: pullRequestNode({ comments: pageBefore('c1', [commentAt('2026-03-02T10:00:00Z')]) }),
    followUps: { 'PR_7 after c1': followUpPage('comments', lastPage([commentAt('2026-03-03T10:00:00Z')])) },
  });

  const pullRequest = await source.pullRequest(repository, 7);

  expect(pullRequest?.comments.map((comment) => comment.at)).toEqual(['2026-03-02T10:00:00Z', '2026-03-03T10:00:00Z']);
});

test('theNextSearchPageIsNotFetchedWhenTheRemainingQuotaIsBelowTheSearchCost', async () => {
  const searchCost = { cost: 4, remaining: 10, resetAt: '2026-03-31T12:00:00Z' };
  const afterFollowUp = { cost: 1, remaining: 3, resetAt: '2026-03-31T12:00:00Z' };
  const source = sourceAnswering({
    searchPages: [
      searchPage(pullRequestNode({ comments: pageBefore('c1', []) }), { rateLimit: searchCost, nextCursor: 's1' }),
      searchPage(pullRequestNode()),
    ],
    followUps: { 'PR_7 after c1': followUpPage('comments', lastPage([]), afterFollowUp) },
  });

  await expect(source.mergedPullRequests(repository, range)).rejects.toThrow(
    'GitHub rate limit is too low to fetch the next page (3 remaining)',
  );
});

test('aPageThatPromisesMoreWithoutACursorIsReportedInsteadOfDropped', async () => {
  const source = sourceAnswering({
    searchPages: [
      searchPage(pullRequestNode({ comments: { pageInfo: { hasNextPage: true, endCursor: null }, nodes: [] } })),
    ],
  });

  await expect(source.mergedPullRequests(repository, range)).rejects.toThrow(
    'GitHub said PR_7 has more comments but gave no cursor to read them',
  );
});

test('aDeletedAccountIsReadAsAuthorAndAsReviewer', async () => {
  const comment = { createdAt: '2026-03-03T09:00:00Z', author: null };
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ author: null, comments: lastPage([comment]) }))],
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect([pullRequest?.author, pullRequest?.comments[0]?.actor]).toEqual([deletedAccount, deletedAccount]);
});

test('aPullRequestWithMoreCommitsThanOnePageKeepsEveryAuthorOnce', async () => {
  const first = commit('C_1', lastPage([author('cy', 'cy@team.dev')]));
  const second = commit('C_2', lastPage([author('cy', 'cy@team.dev'), author(null, 'noreply@anthropic.com')]));
  const source = sourceAnswering({
    searchPages: [searchPage(pullRequestNode({ commits: pageBefore('k1', [first]) }))],
    followUps: { 'PR_7 after k1': followUpPage('commits', lastPage([second])) },
  });

  const [pullRequest] = await source.mergedPullRequests(repository, range);

  expect(pullRequest?.commitAuthors).toEqual([
    { login: 'cy', email: 'cy@team.dev' },
    { email: 'noreply@anthropic.com' },
  ]);
});

test('aCommitWithMoreAuthorsThanOnePageKeepsAllOfThem', async () => {
  const crowded = commit('C_1', pageBefore('a1', [author('cy', 'cy@team.dev')]));
  const source = sourceAnswering({
    pullRequest: pullRequestNode({ commits: lastPage([crowded]) }),
    followUps: { 'C_1 after a1': followUpPage('authors', lastPage([author('claude', 'noreply@anthropic.com')])) },
  });

  const pullRequest = await source.pullRequest(repository, 7);

  expect(pullRequest?.commitAuthors?.map(({ login }) => login)).toEqual(['cy', 'claude']);
});

test('aSinglePullRequestThatIsNotMergedHasNoMergeDate', async () => {
  const source = sourceAnswering({ pullRequest: pullRequestNode({ mergedAt: null }) });

  const pullRequest = await source.pullRequest(repository, 7);

  expect({ state: pullRequest?.state, hasMergeDate: 'mergedAt' in (pullRequest ?? {}) }).toEqual({
    state: 'notMerged',
    hasMergeDate: false,
  });
});
