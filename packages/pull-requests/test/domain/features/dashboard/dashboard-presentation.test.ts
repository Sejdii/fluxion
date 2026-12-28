import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryAgentListSetting } from '@fluxion/people';
import { InMemoryPullRequestSource, InMemoryRepositoryFinder } from '#src/domain/index.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const repository = { host: 'github.com', owner: 'acme', name: 'app' };
const now = new Date('2026-03-20T10:00:00Z');

async function metricOf(id: string, onlyAuthor = false) {
  const ports = {
    pullRequests: new InMemoryPullRequestSource(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
    agentList: new InMemoryAgentListSetting(),
  };
  const request = { period: 'monthly', since: '2026-01-01', until: '2026-03-20', options: { onlyAuthor } };
  const dashboard = await readPullRequests(ports, request, now);
  return dashboard.metrics.find((metric) => metric.id === id);
}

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
