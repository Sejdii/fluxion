import { expect, test } from 'vitest';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { agentUser, commentBy, now, portsOf, pullRequest } from '#test/domain/features/query-metric/agent-fixtures.ts';
import { panelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const range = { since: '2026-01-01', until: '2026-03-20' };
const request = { period: 'monthly', ...range };
const reviewedByAgent = pullRequest({ comments: [commentBy(agentUser, '10')] });

async function metricsFor(overrides: Partial<Parameters<typeof readPullRequests>[1]> = {}) {
  return (await readPullRequests(portsOf([reviewedByAgent]), { ...request, ...overrides }, now)).metrics;
}

async function breakdownFor(
  overrides: Partial<Parameters<typeof readPullRequests>[1]> = {},
  metricId = 'reviewWaitingTime',
) {
  const metric = (await metricsFor(overrides)).find(({ id }) => id === metricId);
  return panelOf(metric, 'weekday-breakdown')?.breakdown;
}

test('theReviewTimesAndCommentsCarryAWeekdayBreakdown', async () => {
  const metrics = await metricsFor();

  expect(metrics.filter((metric) => panelOf(metric, 'weekday-breakdown')).map((metric) => metric.id)).toEqual([
    'reviewWaitingTime',
    'totalReviewTime',
    'comments',
  ]);
});

test.each(['reviewWaitingTime', 'totalReviewTime', 'comments'])(
  'theBreakdownOf_%s_HasTheSameNumbersAsTheCommandLine',
  async (metric) => {
    const options = { includeAgents: true };
    const commandLine = await queryMetric(
      portsOf([reviewedByAgent]),
      { family: 'pr', metric, statistic: 'weekdays', period: 'overall', ...range, options },
      now,
    );

    const breakdown = await breakdownFor({ options }, metric);

    expect(breakdown).toEqual(commandLine.weekdayBreakdown);
  },
);
