import { expect, test } from 'vitest';
import { readPullRequests } from '../../read-pull-requests.js';
import { now, portsOf, pullRequest } from '../query-metric/agent-fixtures.js';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-03-20' };

async function readingsOf(includeAgents?: boolean) {
  const options = includeAgents === undefined ? {} : { options: { includeAgents } };
  const dashboard = await readPullRequests(portsOf([pullRequest()]), { ...request, ...options }, now);
  return Object.fromEntries(
    dashboard.metrics.flatMap(({ id, options: applied }) =>
      applied?.includeAgents === undefined ? [] : [[id, applied.includeAgents]],
    ),
  );
}

test('theMetricsThatAcceptIncludeAgentsSayItIsOffByDefault', async () => {
  const readings = await readingsOf();

  expect(readings).toEqual({
    reviewWaitingTime: false,
    totalReviewTime: false,
    prSize: false,
    comments: false,
    reviewers: false,
  });
});

test('theMetricsThatAcceptIncludeAgentsSayItIsOn', async () => {
  const readings = await readingsOf(true);

  expect(readings).toEqual({
    reviewWaitingTime: true,
    totalReviewTime: true,
    prSize: true,
    comments: true,
    reviewers: true,
  });
});
