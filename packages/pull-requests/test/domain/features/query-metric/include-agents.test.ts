import { panelOf } from '#test/domain/metric-panel.ts';
import { expect, test } from 'vitest';
import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { MetricOptions, PullRequestActivity } from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import {
  agentBot,
  agentUser,
  bob,
  commentBy,
  now,
  otherBot,
  portsOf,
  pullRequest,
} from '#test/domain/features/query-metric/agent-fixtures.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const range = { period: 'monthly', since: '2026-02-01', until: '2026-02-28' };
const included: MetricOptions = { includeAgents: true };

const agentsThenPerson = pullRequest({
  comments: [commentBy(otherBot, '09'), commentBy(agentBot, '10'), commentBy(agentUser, '11'), commentBy(bob, '12')],
});

function query(metric: string, statistic: string, activity = agentsThenPerson, options = included) {
  const request = { family: 'pr', metric, statistic, ...range, options };
  return queryMetric(portsOf([activity]), request, now);
}

async function valueOf(metric: string, statistic: string, activity?: PullRequestActivity) {
  const result = await query(metric, statistic, activity);
  return result.rows[0]?.value;
}

test.each([
  ['reviewWaitingTime', 'median', 2],
  ['comments', 'total', 3],
  ['reviewers', 'median', 3],
  ['commentedPrs', 'share', 100],
  ['totalReviewTime', 'median', 10],
])('includedAgentsCountAsHumanReviewersIn_%s', async (metric, statistic, expected) => {
  expect(await valueOf(metric, statistic)).toBe(expected);
});

const onlyAgents = pullRequest({ comments: [commentBy(agentUser, '09'), commentBy(agentBot, '10')] });

test('aPullRequestOnlyAgentsRespondedToIsCommentedWhenTheyAreIncluded', async () => {
  expect(await valueOf('commentedPrs', 'share', onlyAgents)).toBe(100);
});

test('theCommentedPrsPanelFollowsTheOption', async () => {
  const { metrics } = await readPullRequests(portsOf([onlyAgents]), { ...range, options: included }, now);

  expect(panelOf(metricIn(metrics)('comments'), 'share')?.share.singleValue).toMatchObject({ part: 1 });
});

test('theWaitingDistributionFollowsTheOption', async () => {
  const result = await queryMetric(
    portsOf([agentsThenPerson]),
    {
      family: 'pr',
      metric: 'reviewWaitingTime',
      statistic: 'distribution',
      ...range,
      period: 'overall',
      options: included,
    },
    now,
  );

  expect(result.distribution?.bins.find((bin) => bin.count === 1)?.lower).toBe(1);
});

const agentsOwnReply = pullRequest({ author: agentUser, comments: [commentBy(agentUser, '09')] });

test.each([
  ['comments', 'total', 1],
  ['reviewers', 'median', 0],
  ['reviewWaitingTime', 'median', 10],
])('anAgentAuthorIsNeverTheirOwnReviewerIn_%s', async (metric, statistic, expected) => {
  expect(await valueOf(metric, statistic, agentsOwnReply)).toBe(expected);
});

function metricIn(metrics: DashboardMetric[]) {
  return (id: string) => metrics.find((one) => one.id === id);
}

test('theOptionIsIndependentOfTheAgentMode', async () => {
  const request = { ...range, options: { includeAgents: true, onlyAuthor: true } };

  const { metrics } = await readPullRequests(portsOf([agentsThenPerson]), request, now);

  expect(metricIn(metrics)('agentPrs')).toMatchObject({
    options: { onlyAuthor: true },
    singleValue: { values: { share: 0 } },
  });
  expect(metricIn(metrics)('comments')?.singleValue.values).toMatchObject({ total: 3 });
});

async function includedMetric(id: string) {
  const { metrics } = await readPullRequests(portsOf([agentsThenPerson]), { ...range, options: included }, now);
  return metricIn(metrics)(id);
}

test('theRowsSingleValueAndDistributionOfTheDashboardFollowTheOption', async () => {
  const waiting = await includedMetric('reviewWaitingTime');

  expect(waiting?.rows[0]?.values).toMatchObject({ median: 2 });
  expect(waiting?.singleValue.values).toMatchObject({ median: 2 });
  expect(panelOf(waiting, 'distribution')?.distribution.bins.find((bin) => bin.count === 1)?.lower).toBe(1);
});

test('thePanelsOfTheDashboardFollowTheOption', async () => {
  const total = await includedMetric('totalReviewTime');

  expect(panelOf(total, 'review-time-map')?.map.points[0]).toMatchObject({
    waitingHours: 2,
    completionHours: 8,
    comments: 3,
    commentOffsets: [2, 3, 4],
  });
});

test.each([
  ['prsMerged', 'total'],
  ['agentPrs', 'share'],
])('theOptionIsAUsageErrorFor_%s', async (metric, statistic) => {
  await expect(query(metric, statistic)).rejects.toThrow(
    'Option "includeAgents" works only with reviewWaitingTime, totalReviewTime, prSize, comments, reviewers, commentedPrs',
  );
});
