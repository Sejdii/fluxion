import { expect, test } from 'vitest';
import {
  InMemoryAgentListSetting,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  NO_AGENT_CHANGES,
  explainPullRequest,
  queryMetric,
  type Actor,
  type AgentListChanges,
  type FetchedPullRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '../../../src/index.js';
import { readPullRequests } from '../../read-pull-requests.js';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');

const ann: Actor = { login: 'ann', isBot: false };
const bob: Actor = { login: 'bob', isBot: false };
const agentUser: Actor = { login: 'Claude', isBot: false };
const agentBot: Actor = { login: 'copilot-pull-request-reviewer', isBot: true };
const otherBot: Actor = { login: 'dependabot', isBot: true };

const at = (hour: string) => `2026-02-10T${hour}:00:00Z`;
const commentBy = (actor: Actor, hour: string) => ({ actor, at: at(hour) });

function pullRequest(overrides: Partial<PullRequestActivity> = {}): PullRequestActivity {
  return {
    number: 1,
    author: ann,
    createdAt: at('08'),
    mergedAt: at('18'),
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    ...overrides,
  };
}

const agentThenPerson = pullRequest({
  comments: [commentBy(agentUser, '09'), commentBy(agentBot, '10'), commentBy(bob, '12')],
});

const onlyAgents = pullRequest({
  comments: [commentBy(agentUser, '09')],
  reviewComments: [commentBy(agentBot, '10')],
  reviews: [{ ...commentBy(agentBot, '10'), hasBody: true }],
});

function portsOf(pullRequests: FetchedPullRequest[], changes: AgentListChanges = NO_AGENT_CHANGES) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  return {
    pullRequests: source,
    repositories: new InMemoryRepositoryFinder(repository),
    agentList: new InMemoryAgentListSetting(changes),
  };
}

async function valueOf(
  metric: string,
  statistic: string,
  activity: PullRequestActivity,
  changes?: AgentListChanges,
): Promise<number | null | undefined> {
  const request = { family: 'pr', metric, statistic, period: 'monthly', since: '2026-02-01', until: '2026-02-28' };
  const result = await queryMetric(portsOf([activity], changes), request, now);
  return result.rows[0]?.value;
}

test('anAgentResponseDoesNotEndReviewWaitingTime', async () => {
  expect(await valueOf('reviewWaitingTime', 'median', agentThenPerson)).toBe(4);
});

test('theWaitingDistributionLeavesAgentsOutToo', async () => {
  const request = {
    family: 'pr',
    metric: 'reviewWaitingTime',
    statistic: 'distribution',
    period: 'overall',
    since: '2026-02-01',
    until: '2026-02-28',
  };

  const { distribution } = await queryMetric(portsOf([agentThenPerson]), request, now);

  expect(distribution?.bins.find((bin) => bin.count === 1)?.lower).toBe(4);
});

test.each([
  ['comments', 'total', 1],
  ['reviewers', 'median', 1],
])('anAgentIsNotCountedIn_%s', async (metric, statistic, expected) => {
  const value = await valueOf(metric, statistic, agentThenPerson);

  expect(value).toBe(expected);
});

test.each([
  ['reviewWaitingTime', 'median', 10],
  ['comments', 'total', 0],
  ['reviewers', 'median', 0],
  ['commentedPrs', 'share', 0],
])('aPullRequestOnlyAgentsRespondedToReadsAsUnreviewedIn_%s', async (metric, statistic, expected) => {
  const value = await valueOf(metric, statistic, onlyAgents);

  expect(value).toBe(expected);
});

test('anAgentsRepliesOnItsOwnPullRequestAreNotComments', async () => {
  const byAgent = pullRequest({ author: agentUser, comments: [commentBy(agentUser, '09'), commentBy(bob, '10')] });

  const value = await valueOf('comments', 'total', byAgent);

  expect(value).toBe(1);
});

const answeredByAuthorFirst = pullRequest({ comments: [commentBy(ann, '09'), commentBy(bob, '10')] });

test.each([
  ['comments', 'total', 2],
  ['reviewers', 'median', 1],
  ['reviewWaitingTime', 'median', 2],
])('aPersonsOwnRepliesKeepTheirReadingIn_%s', async (metric, statistic, expected) => {
  const value = await valueOf(metric, statistic, answeredByAuthorFirst);

  expect(value).toBe(expected);
});

test('aBotThatIsNotOnTheAgentListStaysExcluded', async () => {
  const activity = pullRequest({ comments: [commentBy(otherBot, '09')] });

  const value = await valueOf('comments', 'total', activity);

  expect(value).toBe(0);
});

test.each([
  ['comments', 'total', 0],
  ['reviewWaitingTime', 'median', 10],
  ['commentedPrs', 'share', 0],
])('anAddedEntryExcludesItsAccountFrom_%s', async (metric, statistic, expected) => {
  const byBob = pullRequest({ comments: [commentBy(bob, '09')] });

  const value = await valueOf(metric, statistic, byBob, { added: ['BOB[bot]'], disabled: [] });

  expect(value).toBe(expected);
});

test('aDisabledEntryCountsItsAccountAgain', async () => {
  const byClaude = pullRequest({ comments: [commentBy(agentUser, '09')] });

  const value = await valueOf('comments', 'total', byClaude, { added: [], disabled: ['claude[bot]'] });

  expect(value).toBe(1);
});

test('theDashboardAndItsReviewTimeMapLeaveAgentsOut', async () => {
  const request = { period: 'monthly', since: '2026-02-01', until: '2026-02-28' };

  const { metrics } = await readPullRequests(portsOf([agentThenPerson]), request, now);
  const metric = (id: string) => metrics.find((one) => one.id === id);

  expect(metric('reviewWaitingTime')?.singleValue.values).toMatchObject({ median: 4 });
  expect(metric('comments')?.singleValue.values).toMatchObject({ total: 1 });
  expect(metric('comments')?.sharePanel?.singleValue).toMatchObject({ commented: 1 });
  expect(metric('reviewers')?.singleValue.values).toMatchObject({ median: 1 });
  expect(metric('totalReviewTime')?.reviewTimeMap?.points[0]).toMatchObject({
    waitingHours: 4,
    completionHours: 6,
    comments: 1,
    commentOffsets: [4],
  });
});

test('aPullRequestOnlyAgentsRespondedToHasNoCompletionTime', async () => {
  const request = { period: 'monthly', since: '2026-02-01', until: '2026-02-28' };

  const { metrics } = await readPullRequests(portsOf([onlyAgents]), request, now);
  const map = metrics.find((one) => one.id === 'totalReviewTime')?.reviewTimeMap;

  expect(map?.points[0]).toMatchObject({ waitingHours: 10, completionHours: null, commentOffsets: [] });
});

test('explainReadsResponsesByTheSameRule', async () => {
  const { facts } = await explainPullRequest(portsOf([agentThenPerson]), { number: 1 });

  expect(facts).toMatchObject({
    firstResponse: { kind: 'human', by: 'bob', at: at('12') },
    comments: 1,
    reviewers: ['bob'],
  });
});
