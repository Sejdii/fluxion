import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { announced, chartCursor, focusTheChart } from '#test/dom/chart-cursor.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { drag, dragHighlight, moveTo, pressOn, release } from '#test/dom/zoom.ts';
import { byGroup } from '#test/fake-source.ts';

const months = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`);
const rows = months.map((period) => aDashboardRow({ period }));
const metrics = [aDashboardMetric({ id: 'prsMerged', rows })];
const lastTwoMonths = '2026-11-01 to 2026-12-31';

function answerTo({ since, until, fitPeriod }: GroupQuery) {
  const range = fitPeriod ? { since, until } : { since: '2026-01-01', until: '2026-12-31' };
  return aDashboard({ range, metrics });
}

async function opened() {
  const user = await mountApp({ dashboard: { result: byGroup({ pr: async (query) => answerTo(query) }) } });
  focusTheChart();
  return user;
}

test('enterZoomsToThePeriodsSelectedWithShiftAndArrows', async () => {
  const user = await opened();

  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}{Enter}');

  expect(await screen.findByText(lastTwoMonths)).toBeDefined();
});

const zoomOut = () => screen.getByRole('button', { name: 'Zoom out' });

async function zoomedByKeyboard() {
  const user = await opened();
  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}{Enter}');
  await screen.findByText(lastTwoMonths);
  return user;
}

test('homeAndEndMoveTheCursorAcrossTheWholeRange', async () => {
  const user = await opened();

  await user.keyboard('{Home}{Shift>}{ArrowRight}{/Shift}{Enter}');

  expect(await screen.findByText('2026-01-01 to 2026-02-28')).toBeDefined();
});

test('escapeClearsTheSelection', async () => {
  const user = await opened();

  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}{Escape}');

  expect(dragHighlight()).toBeNull();
});

test('movingWithoutShiftDropsTheSelection', async () => {
  const user = await opened();

  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}{ArrowLeft}');

  expect(dragHighlight()).toBeNull();
});

test('tabbingAwayClearsTheSelectionButKeepsTheCursor', async () => {
  const user = await opened();
  await user.keyboard('{ArrowLeft}{ArrowLeft}{Shift>}{ArrowLeft}{/Shift}');

  await user.tab();
  focusTheChart();

  expect(dragHighlight()).toBeNull();
  expect(screen.getByRole('tooltip').textContent).toContain('2026-09');
});

test('theChartStartsWithTheCursorOnTheLatestPeriod', async () => {
  await opened();

  expect(screen.getByRole('tooltip').textContent).toContain('2026-12');
});

test('theSelectionShowsTheSameHighlightAsADrag', async () => {
  const user = await opened();

  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');

  expect(dragHighlight()?.textContent).toBe('2026-11-01 → 2026-12-31');
});

test('theKeyHintShowsOnlyWhileTheChartHasFocus', async () => {
  const user = await opened();
  expect(screen.getByText(/Shift \+ ← → select/)).toBeDefined();

  await user.tab();

  expect(screen.queryByText(/Shift \+ ← → select/)).toBeNull();
});

test('theChartDescribesItsKeys', async () => {
  await opened();

  const description = document.getElementById(chartCursor().getAttribute('aria-describedby') ?? '');

  expect(description?.textContent).toContain('Enter zooms to the selection');
});

test('theCursorPeriodIsAnnounced', async () => {
  const user = await opened();

  await user.keyboard('{ArrowLeft}');

  expect(announced()).toContain('2026-11, Median 1, p90 2, n 10');
});

test('theSelectionIsAnnouncedWithItsDaysAndPeriodCount', async () => {
  const user = await opened();

  await user.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}');

  expect(announced()).toContain('Selected 2026-10-01 to 2026-12-31, 3 periods');
});

test('enterOnOnePeriodSaysThatZoomingNeedsTwo', async () => {
  const user = await opened();

  await user.keyboard('{Enter}');

  expect(announced()).toContain('Select at least two periods to zoom');
});

test('theNewRangeIsAnnouncedAfterTheZoomLoads', async () => {
  await zoomedByKeyboard();

  expect(announced()).toContain('Showing 2026-11-01 to 2026-12-31 by month');
});

test('focusReturnsToTheChartAfterAKeyboardZoom', async () => {
  await zoomedByKeyboard();

  expect(document.activeElement).toBe(chartCursor());
});

test('focusReturnsToTheChartAfterAKeyboardZoomOut', async () => {
  const user = await zoomedByKeyboard();
  zoomOut().focus();

  await user.keyboard('{Enter}');
  await screen.findByText('2026-01-01 to 2026-12-31');

  expect(document.activeElement).toBe(chartCursor());
});

test('zoomingOutWithTheMouseDoesNotFocusTheChart', async () => {
  const user = await zoomedByKeyboard();

  await user.click(zoomOut());
  await screen.findByText('2026-01-01 to 2026-12-31');

  expect(document.activeElement).not.toBe(chartCursor());
});

test('aDragDoesNotFocusTheChart', async () => {
  const user = await mountApp({ dashboard: { result: byGroup({ pr: async (query) => answerTo(query) }) } });

  await drag(user, 10, 11);
  await screen.findByText(lastTwoMonths);

  expect(document.activeElement).not.toBe(chartCursor());
});

test('chartKeysAreIgnoredWhileADragIsInProgress', async () => {
  const user = await opened();
  await pressOn(user, 2);
  await moveTo(user, 4);

  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');

  expect(dragHighlight()?.textContent).toBe('2026-03-01 → 2026-05-31');
});

test('chartKeysAreIgnoredFromTheMomentTheMouseIsPressed', async () => {
  const user = await opened();
  await pressOn(user, 2);

  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');

  expect(dragHighlight()).toBeNull();
});

test('pressingTheMouseOnTheChartDropsTheKeyboardSelection', async () => {
  const user = await opened();
  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');

  await pressOn(user, 2);
  await release(user);

  expect(dragHighlight()).toBeNull();
});

test('repeatingAMessageAnnouncesItAgain', async () => {
  const user = await opened();
  await user.keyboard('{Enter}');
  const first = screen.getByText('Select at least two periods to zoom');

  await user.keyboard('{Enter}');

  expect(screen.getByText('Select at least two periods to zoom')).not.toBe(first);
});

test('focusingTheChartShowsTheCursorTooltipOverARestingMouse', async () => {
  const user = await mountApp({ dashboard: { result: byGroup({ pr: async (query) => answerTo(query) }) } });
  await moveTo(user, 2);

  focusTheChart();

  expect(screen.getByRole('tooltip').textContent).toContain('2026-12');
});
