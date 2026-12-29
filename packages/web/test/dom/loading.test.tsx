import type { Dashboard } from '@fluxion/pull-requests';
import { act, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { mountApp, renderApp } from '#test/dom/mount-app.tsx';
import { pending } from '#test/dom/pending.ts';
import { metricRow } from '#test/dom/rail.ts';
import { openSettings, periodButton, settingsButton } from '#test/dom/settings-panel.ts';
import { byGroup } from '#test/fake-source.ts';

const MESSAGE_INTERVAL_MS = 1800;

afterEach(() => {
  vi.useRealTimers();
});

const loadedDashboard = aDashboard({ metrics: [aDashboardMetric({ id: 'prSize', unit: 'lines' })] });

const prResult = (result: () => Promise<Dashboard>): DashboardSource['result'] => byGroup({ pr: result });

const chart = () => screen.queryByRole('img', { name: /per period/ });

function loadedOnceThen(later: Promise<Dashboard>): DashboardSource['result'] {
  let loads = 0;
  return prResult(() => (loads++ === 0 ? Promise.resolve(loadedDashboard) : later));
}

function failable() {
  let failing = false;
  const result = prResult(async () => {
    if (failing) throw new Error('boom');
    return loadedDashboard;
  });
  return { result, fail: (on: boolean) => (failing = on) };
}

function slowable() {
  let slow = true;
  const result: DashboardSource['result'] = (_group, _query, _refresh, options) => {
    if (!slow) return Promise.resolve(loadedDashboard);
    options?.onProgress?.({ fetchedMonths: 1, totalMonths: 12 });
    return pending<Dashboard>().promise;
  };
  return { result, speedUp: () => (slow = false) };
}

test('refreshingClearsOldRowsAndChartsAndDisablesTheControlsUntilTheLoadEnds', async () => {
  const reload = pending<Dashboard>();
  const user = await mountApp({ dashboard: { result: loadedOnceThen(reload.promise) } });
  await openSettings(user);
  const repository = () => screen.getByRole('checkbox', { name: 'acme/app' });

  await user.click(screen.getByRole('button', { name: 'Refresh' }));

  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(chart()).toBeNull();
  expect(screen.getByRole('status')).toBeDefined();
  expect(periodButton('Month').disabled).toBe(true);
  expect(repository().matches(':disabled')).toBe(true);
  await act(async () => reload.resolve(loadedDashboard));
  expect(metricRow('prSize')).toBeDefined();
  expect(periodButton('Month').disabled).toBe(false);
});

test('theFirstLoadShowsTheSkeletonWithoutSettings', async () => {
  const load = pending<Dashboard>();

  renderApp({ dashboard: { result: prResult(() => load.promise) } });

  expect(await screen.findByRole('status')).toBeDefined();
  expect(() => settingsButton()).toThrow();
  await act(async () => load.resolve(loadedDashboard));
  expect(settingsButton()).toBeDefined();
});

test('theStatusLineCyclesThroughTheMessages', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const messages = ['Loading all 7 metrics…', { counted: 'Fetching {count} merged pull requests…', uncounted: '' }];
  renderApp({
    dashboard: {
      groups: async () => [aGroup({ loadingMessages: messages })],
      result: prResult(() => pending<Dashboard>().promise),
    },
  });
  await screen.findByRole('status');
  const shown = () => screen.getByRole('status').textContent;
  const next = () => act(() => vi.advanceTimersByTime(MESSAGE_INTERVAL_MS));
  const first = shown();

  next();
  const second = shown();
  next();

  expect([first, second, shown()]).toEqual([
    'Loading all 7 metrics…',
    'Fetching 5 merged pull requests…',
    'Loading all 7 metrics…',
  ]);
});

test('theLoadingScreenShowsAsManyMetricsAsTheGroupHasCharts', async () => {
  renderApp({
    dashboard: {
      groups: async () => [aGroup({ chartCount: 3 })],
      result: prResult(() => pending<Dashboard>().promise),
    },
  });

  await screen.findByRole('status');

  expect(screen.getAllByTestId('metric-placeholder')).toHaveLength(3);
});

test('aFailedReloadShowsTheErrorWithoutOldDataAndRetryLoadsTheData', async () => {
  const { result, fail } = failable();
  const user = await mountApp({ dashboard: { result } });
  fail(true);

  await user.click(screen.getByRole('button', { name: 'Refresh' }));

  expect((await screen.findByRole('alert')).textContent).toBe('boom');
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(chart()).toBeNull();
  await openSettings(user);
  expect(periodButton('Month').disabled).toBe(false);
  fail(false);
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('option', { name: /^prSize/ })).toBeDefined();
  await openSettings(user);
  expect(periodButton('Month').getAttribute('aria-pressed')).toBe('true');
});

test('cancellingASlowLoadEnablesTheControlsAndLoadingAgainLoadsTheData', async () => {
  const { result, speedUp } = slowable();
  const user = renderApp({ dashboard: { result } });

  await user.click(await screen.findByRole('button', { name: 'Cancel' }));

  expect(screen.getByRole('heading', { name: 'Pull requests not loaded' })).toBeDefined();
  await openSettings(user);
  expect(periodButton('Month').disabled).toBe(false);
  speedUp();
  await user.click(screen.getByRole('button', { name: 'Load pull requests' }));
  expect(await screen.findByRole('option', { name: /^prSize/ })).toBeDefined();
});
