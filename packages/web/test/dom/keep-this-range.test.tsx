import { screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { DashboardSource } from '#src/dashboard-state.ts';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { renderApp } from '#test/dom/mount-app.tsx';
import { pending } from '#test/dom/pending.ts';
import { selectedRow } from '#test/dom/rail.ts';
import { dragAcrossTheChart } from '#test/dom/zoom.ts';
import { byGroup } from '#test/fake-source.ts';

const firstZoom = '2026-03-01 to 2026-04-30';

function historyOf({ since, until }: GroupQuery) {
  const months = since === '2026-03-01' ? ['2026-04', '2026-05'] : ['2026-03', '2026-04'];
  const rows = months.map((period) => aGitDashboardRow({ period }));
  return aGitDashboard({
    range: { since, until },
    metrics: ['linesChanged', 'totalLines'].map((id) => aGitDashboardMetric({ id, rows })),
  });
}

type History = ReturnType<typeof historyOf>;
type OnProgress = NonNullable<Parameters<DashboardSource['result']>[3]>['onProgress'];

function zoomedRangeAnswers(zoomed: (onProgress: OnProgress) => Promise<History>) {
  return async (query: GroupQuery, onProgress: OnProgress) =>
    query.since === '2026-03-01' ? zoomed(onProgress) : historyOf(query);
}

const offline = async (): Promise<History> => {
  throw new Error('No connection');
};

function stillFetching(onProgress: OnProgress): Promise<History> {
  onProgress?.({ fetchedMonths: 1, totalMonths: 2 });
  return pending<History>().promise;
}

async function zoomedIn(
  answer: (query: GroupQuery, onProgress: OnProgress) => Promise<History> = async (query) => historyOf(query),
) {
  const loads: GroupQuery[] = [];
  const user = renderApp({
    dashboard: {
      groups: async () => [aGroup({ id: 'git', label: 'Git history' }), aGroup()],
      result: byGroup({
        git: (query, _refresh, options) => {
          loads.push(query);
          return answer(query, options?.onProgress);
        },
        pr: async () => aDashboard({ metrics: [aDashboardMetric({ id: 'prSize' })] }),
      }),
    },
  });
  await user.click(await screen.findByRole('button', { name: /^Git history/ }));
  await screen.findAllByRole('option');
  await dragAcrossTheChart(user);
  return { user, loads };
}

const keepButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Keep this range' });
const zoomOutButton = () => screen.queryByRole<HTMLButtonElement>('button', { name: 'Zoom out' });

test('keepingTheRangeClosesTheZoomOutButton', async () => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);

  await user.click(keepButton());

  expect(zoomOutButton()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Keep this range' })).toBeNull();
});

test('keepingTheRangeLeavesTheRangeAsItIs', async () => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);

  await user.click(keepButton());

  expect(screen.getByText(firstZoom)).toBeDefined();
});

test('keepingTheRangeReloadsNothing', async () => {
  const { user, loads } = await zoomedIn();
  await screen.findByText(firstZoom);
  const loaded = loads.length;

  await user.click(keepButton());

  expect(loads).toHaveLength(loaded);
});

test('zoomingOutAfterKeepingARangeReturnsOnlyToThatRange', async () => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);
  await user.click(keepButton());
  await dragAcrossTheChart(user);
  await screen.findByText('2026-04-01 to 2026-05-31');

  await user.click(screen.getByRole('button', { name: 'Zoom out' }));

  expect(await screen.findByText(firstZoom)).toBeDefined();
  expect(zoomOutButton()).toBeNull();
});

test('theRangeCannotBeKeptWhileItIsLoading', async () => {
  await zoomedIn(zoomedRangeAnswers(() => pending<History>().promise));

  await waitFor(() => expect(keepButton().disabled).toBe(true));
});

test('theRangeCanBeKeptAfterItFailedToLoad', async () => {
  const { user } = await zoomedIn(zoomedRangeAnswers(offline));
  await screen.findByText('No connection');

  await user.click(keepButton());

  expect(zoomOutButton()).toBeNull();
});

test.each(['{Enter}', ' '])('pressing_%s_OnTheCloseButtonKeepsTheRange', async (key) => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);
  screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom out' }).focus();
  await user.tab();

  await user.keyboard(key);

  expect(zoomOutButton()).toBeNull();
});

test('keepingTheRangeFocusesTheSelectedMetric', async () => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);
  await user.click(screen.getByRole('option', { name: /^totalLines/ }));

  await user.click(keepButton());

  expect(selectedRow().getAttribute('aria-label')).toMatch(/^totalLines/);
  expect(document.activeElement).toBe(selectedRow());
});

test('keepingARangeThatFailedToLoadFocusesRetry', async () => {
  const { user } = await zoomedIn(zoomedRangeAnswers(offline));
  await screen.findByText('No connection');

  await user.click(keepButton());

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Retry' }));
});

test('keepingARangeWhoseLoadWasCancelledFocusesLoad', async () => {
  const { user } = await zoomedIn(zoomedRangeAnswers(stillFetching));
  await user.click(await screen.findByRole('button', { name: 'Cancel' }));

  await user.click(keepButton());

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Load git history' }));
});

test('keepingTheRangeOnAGroupWithoutTheChosenMetricFocusesTheShownOne', async () => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);
  await user.click(screen.getByRole('option', { name: /^totalLines/ }));
  await user.click(screen.getByRole('tab', { name: 'Pull requests' }));
  await screen.findByRole('option', { name: /^prSize/ });

  await user.click(keepButton());

  expect(document.activeElement).toBe(selectedRow());
});
