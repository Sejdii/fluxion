import { InMemoryPullRequestSource, type Dashboard } from '@fluxion/pull-requests';
import { InMemorySprintSetting } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { composeDashboard, composeCli, type Adapters, dashboardServer } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const EDITED = { start: '2026-05-11', end: '2026-05-17' };

function adaptersWithASprint() {
  const source = new InMemoryPullRequestSource();
  source.set(web, [mergedOn('2026-05-05', 1), mergedOn('2026-05-12', 2)]);
  return adaptersOver({
    pullRequests: source,
    sprint: new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' }),
    repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
  });
}

async function dashboardOver(adapters: Adapters) {
  const api = dashboardServer(await composeDashboard(adapters, {}), '/srv/web');
  const labels = async () => {
    const query = 'period=sprint&since=2026-05-04&until=2026-05-31';
    const response = await api.request(`/api/pr/jobs?${query}`, { method: 'POST' });
    return ((await response.json()) as Dashboard).metrics[0]?.rows.map((row) => row.period);
  };
  const edit = async () => {
    const response = await api.request('/api/sprint', { method: 'PUT', body: JSON.stringify(EDITED) });
    return { status: response.status, body: (await response.json()) as unknown };
  };
  return { labels, edit };
}

async function printedBy(adapters: Adapters) {
  const query = ['pr', 'prsMerged', 'total', 'sprint', '--since', '2026-05-04', '--until', '2026-05-17'];
  return (await outcomeOf(composeCli(adapters), query)).stdout;
}

test('settingTheSprintRegroupsTheResultsWithoutRestarting', async () => {
  const adapters = adaptersWithASprint();
  const { labels, edit } = await dashboardOver(adapters);
  const before = await labels();

  const answer = await edit();

  expect({
    answer,
    stored: await adapters.sprint.get(),
    before,
    after: await labels(),
    printed: await printedBy(adapters),
  }).toEqual({
    answer: {
      status: 200,
      body: { sprint: { sprint: EDITED, current: { since: '2026-05-18', until: '2026-05-24' }, days: 7 } },
    },
    stored: EDITED,
    before: ['2026-05-04', '2026-05-18'],
    after: ['2026-05-04', '2026-05-11', '2026-05-18', '2026-05-25'],
    printed: 'period      prsMerged  n\n2026-05-04  1          1\n2026-05-11  1          1\n',
  });
});
