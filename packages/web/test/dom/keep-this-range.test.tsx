import { screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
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

function zoomedRangeAnswers(zoomed: () => Promise<History>) {
  return async (query: GroupQuery) => (query.since === '2026-03-01' ? zoomed() : historyOf(query));
}

async function zoomedIn(answer = async (query: GroupQuery) => historyOf(query)) {
  const loads: GroupQuery[] = [];
  const user = await mountApp({
    dashboard: {
      groups: async () => [aGroup({ id: 'git', label: 'Git history' })],
      result: byGroup({
        git: (query) => {
          loads.push(query);
          return answer(query);
        },
      }),
    },
  });
  await dragAcrossTheChart(user);
  return { user, loads };
}

const keepButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Keep this range' });
const zoomOutButton = () => screen.queryByRole<HTMLButtonElement>('button', { name: 'Zoom out' });

test('keepingTheRangeClosesTheZoomOutButtonAndLeavesTheRange', async () => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);

  await user.click(keepButton());

  expect(zoomOutButton()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Keep this range' })).toBeNull();
  expect(screen.getByText(firstZoom)).toBeDefined();
});

test('keepingTheRangeReloadsNothing', async () => {
  const { user, loads } = await zoomedIn();
  await screen.findByText(firstZoom);
  const loaded = loads.length;

  await user.click(keepButton());

  expect(loads).toHaveLength(loaded);
  expect(screen.getAllByRole('option')).toHaveLength(2);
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
  const offline = async (): Promise<History> => {
    throw new Error('No connection');
  };
  const { user } = await zoomedIn(zoomedRangeAnswers(offline));
  await screen.findByText('No connection');

  await user.click(keepButton());

  expect(zoomOutButton()).toBeNull();
});

test.each(['{Enter}', ' '])('pressing_%s_KeepsTheRangeAndFocusesTheSelectedMetric', async (key) => {
  const { user } = await zoomedIn();
  await screen.findByText(firstZoom);
  await user.click(screen.getByRole('option', { name: /^totalLines/ }));
  screen.getByRole<HTMLButtonElement>('button', { name: 'Zoom out' }).focus();
  await user.tab();

  await user.keyboard(key);

  expect(zoomOutButton()).toBeNull();
  expect(selectedRow().getAttribute('aria-label')).toMatch(/^totalLines/);
  expect(document.activeElement).toBe(selectedRow());
});
