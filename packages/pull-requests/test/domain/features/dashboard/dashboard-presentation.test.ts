import { expect, test } from 'vitest';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { finding, portsOver, sourceOf } from '#test/domain/repository-ports.ts';

const repository = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');

async function metricsOf(onlyAuthor = false) {
  const ports = portsOver({ pullRequests: sourceOf(), repositories: finding(repository) });
  const request = { period: 'monthly', since: '2026-01-01', until: '2026-03-20', options: { onlyAuthor } };
  const dashboard = await readPullRequests(ports, request, now);
  return dashboard.metrics;
}

async function metricOf(id: string, onlyAuthor = false) {
  return (await metricsOf(onlyAuthor)).find((metric) => metric.id === id);
}

test('theMetricsArePositionedInTheirRailOrder', async () => {
  const metrics = await metricsOf();

  const inOrder = [...metrics].sort((a, b) => a.presentation.position - b.presentation.position);

  expect(inOrder.map((metric) => metric.presentation.name)).toEqual([
    'Review waiting time',
    'Total review time',
    'PRs merged',
    'PR size',
    'Comments',
    'Reviewers',
    'Agent PR share',
  ]);
});

test('aMetricCarriesItsPresentation', async () => {
  expect((await metricOf('reviewWaitingTime'))?.presentation).toEqual({
    name: 'Review waiting time',
    help: 'median, ready for review → first response',
    preference: 'lower',
    words: ['slower', 'faster'],
    position: 0,
  });
});

test('aMetricWithoutAPreferenceOrTrendWordsIsNeutralAndCountsMore', async () => {
  expect((await metricOf('comments'))?.presentation).toMatchObject({ preference: 'neutral', words: ['more', 'fewer'] });
});

test('theHelpTextDescribesTheOnlyAuthorReading', async () => {
  expect((await metricOf('agentPrs', true))?.presentation.help).toBe(
    'share of merged PRs that an agent account opened',
  );
});

test('agentPrShareIsViewedAsAnAgentShare', async () => {
  expect((await metricOf('agentPrs'))?.view).toEqual({ kind: 'agentShare' });
});
