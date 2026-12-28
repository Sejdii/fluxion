import type { GroupResult, NoticePanel } from '@fluxion/insight';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { AppView } from '#src/AppView.tsx';
import { createLoadSession } from '#src/load-session.ts';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { byGroup, fakeSource } from '#test/fake-source.ts';
import { memoryStorage } from '#test/memory-storage.ts';

const settle = () => new Promise((resolve) => setImmediate(resolve));

const deployments = aGroup({
  id: 'deploy',
  label: 'Deployments',
  noun: 'releases',
  loadingMessages: ['Reading releases…'],
  options: [],
  chartCount: 1,
});

const metric = aDashboardMetric({ id: 'leadTime', rows: [aDashboardRow()] });

const notice: NoticePanel = { kind: 'notice', tone: 'info', text: 'Rollbacks are not counted' };

const result: GroupResult = {
  ...aDashboard({
    n: 12,
    metrics: [{ ...metric, presentation: { ...metric.presentation, name: 'Deploy frequency' } }],
  }),
  panels: [notice],
};

async function opened(asked: GroupQuery[] = []) {
  const source = fakeSource({
    groups: async () => [deployments],
    result: byGroup({ deploy: async (query) => (asked.push(query), result) }),
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => new Date('2026-11-22') });
  session.start();
  await settle();
  return session;
}

async function shown(): Promise<string> {
  const session = await opened();
  const html = renderToStaticMarkup(<AppView state={{ ...session.getState(), ...session }} />);
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

test('aNewGroupShowsItsMetrics', async () => {
  expect(await shown()).toContain('Deploy frequency');
});

test('aNewGroupShowsItsPanels', async () => {
  expect(await shown()).toContain('Rollbacks are not counted');
});

test('aNewGroupCountsInItsOwnNoun', async () => {
  expect(await shown()).toContain('12 releases');
});

test('aGroupThatIgnoresIncludeAgentsIsNotReloadedForIt', async () => {
  const asked: GroupQuery[] = [];
  const session = await opened(asked);

  session.chooseIncludeAgents(true);
  await settle();

  expect(asked.map(({ includeAgents }) => includeAgents)).toEqual([false]);
});

test('beforeTheGroupsAreFoundTheLoadingScreenNamesNoGroup', () => {
  const session = createLoadSession({ source: fakeSource(), storage: memoryStorage(), today: () => new Date() });
  session.start();

  const html = renderToStaticMarkup(<AppView state={{ ...session.getState(), ...session }} />);

  expect(html).toContain('>Loading metrics…<');
});

test('aLoadingNewGroupShowsItsOwnMessages', async () => {
  const source = fakeSource({
    groups: async () => [deployments],
    result: () => new Promise<GroupResult>(() => undefined),
  });
  const session = createLoadSession({ source, storage: memoryStorage(), today: () => new Date() });
  session.start();
  await settle();

  const html = renderToStaticMarkup(<AppView state={{ ...session.getState(), ...session }} />);

  expect(html).toContain('>Reading releases…<');
});
