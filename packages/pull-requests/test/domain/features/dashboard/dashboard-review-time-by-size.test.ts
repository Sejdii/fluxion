import { panelOf } from '#test/domain/metric-panel.ts';
import { expect, test } from 'vitest';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { agentUser, commentBy, now, portsOf, pullRequest } from '#test/domain/features/query-metric/agent-fixtures.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-03-20' };

async function metricsFor(includeAgents = false) {
  const reviewedByAgent = pullRequest({ comments: [commentBy(agentUser, '10')] });
  const asked = { ...request, options: { includeAgents } };
  return (await readPullRequests(portsOf([reviewedByAgent]), asked, now)).metrics;
}

async function bySizeFor(includeAgents = false) {
  return panelOf(
    (await metricsFor(includeAgents)).find((metric) => metric.id === 'prSize'),
    'review-time-by-size',
  )?.bySize;
}

test('onlyPrSizeCarriesReviewTimeBySize', async () => {
  const metrics = await metricsFor();

  expect(metrics.filter((metric) => panelOf(metric, 'review-time-by-size')).map((metric) => metric.id)).toEqual([
    'prSize',
  ]);
});

test('reviewTimeBySizeHasEveryBinOfTheWholeRange', async () => {
  const bySize = await bySizeFor();

  expect(bySize?.bins.map((bin) => [bin.lower, bin.n])).toEqual([
    [0, 1],
    [50, 0],
    [200, 0],
    [500, 0],
    [1000, 0],
  ]);
});

test('withoutIncludeAgentsAnAgentReviewIsNoResponse', async () => {
  const bySize = await bySizeFor();

  expect(bySize?.bins[0]?.waiting.median).toBe(10);
});

test('withIncludeAgentsAnAgentReviewIsTheFirstResponse', async () => {
  const bySize = await bySizeFor(true);

  expect(bySize?.bins[0]?.waiting.median).toBe(2);
});
