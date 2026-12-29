import { expect, test } from 'vitest';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { finding, portsOver, sourceOf } from '#test/domain/repository-ports.ts';

const repository = { host: 'github.com', owner: 'acme', name: 'app' };

test('eachMetricListsItsPanelsInTheOrderTheDashboardShowsThem', async () => {
  const source = sourceOf([repository, []]);
  const ports = portsOver({ pullRequests: source, repositories: finding(repository) });

  const { metrics } = await readPullRequests(ports, { period: 'monthly' }, new Date('2026-03-20T10:00:00Z'));

  const panelKinds = metrics.map((metric) => [metric.id, (metric.panels ?? []).map((panel) => panel.kind)]);
  expect(Object.fromEntries(panelKinds)).toEqual({
    prsMerged: ['weekly-heatmap', 'calendar-heatmap'],
    reviewWaitingTime: ['distribution', 'weekday-breakdown'],
    totalReviewTime: ['share', 'review-time-map', 'weekday-breakdown'],
    prSize: ['review-time-by-size'],
    comments: ['share', 'weekday-breakdown'],
    reviewers: [],
    agentPrs: ['agent-tally'],
  });
});
