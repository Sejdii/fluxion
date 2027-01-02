import { cleanup, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { aGitDashboard, aGitDashboardMetric } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { presented } from '#test/builders/presentation.ts';
import { mountApp, renderApp } from '#test/dom/mount-app.tsx';
import { pending } from '#test/dom/pending.ts';
import { headingText, metricRow } from '#test/dom/rail.ts';
import { dateInput, openSettings } from '#test/dom/settings-panel.ts';
import { dragAcrossTheChart } from '#test/dom/zoom.ts';
import { byGroup } from '#test/fake-source.ts';

const rows = [aDashboardRow({ period: '2026-01' }), aDashboardRow({ period: '2026-02' })];

const metrics = [
  aDashboardMetric({ ...presented('First', { position: 0 }), rows }),
  aDashboardMetric(presented('Second', { position: 1 })),
];

const oneGroup: Partial<DashboardSource> = { result: byGroup({ pr: async () => aDashboard({ metrics }) }) };

const twoGroups: Partial<DashboardSource> = {
  groups: async () => [aGroup(), aGroup({ id: 'git', label: 'Git' })],
  result: byGroup({
    pr: async () => aDashboard({ metrics }),
    git: async () => aGitDashboard({ metrics: [aGitDashboardMetric()] }),
  }),
};

const mounted = () => mountApp({ dashboard: oneGroup });

const cards = () => screen.queryAllByRole('option');
const hideButton = () => screen.getByRole('button', { name: 'Hide metrics' });
const showButton = () => screen.getByRole('button', { name: 'Show metrics' });
const anyRailButton = () => screen.queryByRole('button', { name: /^(Hide|Show) metrics$/ });
const pressShortcut = (user: ReturnType<typeof renderApp>, modifier?: string) =>
  user.keyboard(modifier ? `{${modifier}>}[[{/${modifier}}` : '[[');

function screenWidth(narrow: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: narrow && query === '(max-width: 900px)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function renderAgain() {
  cleanup();
  return renderApp({ dashboard: oneGroup });
}

test('theRailIsShownByDefault', async () => {
  await mounted();

  expect(cards()).toHaveLength(2);
  expect(hideButton().title).toBe('Hide metrics ( [ )');
});

test('theButtonHidesAndShowsTheRail', async () => {
  const user = await mounted();

  await user.click(hideButton());

  expect(cards()).toHaveLength(0);
  expect(showButton().title).toBe('Show metrics ( [ )');

  await user.click(showButton());

  expect(cards()).toHaveLength(2);
});

test('theBracketKeyHidesAndShowsTheRail', async () => {
  const user = await mounted();

  await pressShortcut(user);

  expect(cards()).toHaveLength(0);

  await pressShortcut(user);

  expect(cards()).toHaveLength(2);
});

test('theBracketKeyIsIgnoredWhileTyping', async () => {
  const user = await mounted();
  await openSettings(user);

  await user.click(dateInput('From'));
  await pressShortcut(user);

  expect(cards()).toHaveLength(2);
});

test.each(['Control', 'Alt', 'Meta'])('theBracketKeyIsIgnoredWith%s', async (modifier) => {
  const user = await mounted();

  await pressShortcut(user, modifier);

  expect(cards()).toHaveLength(2);
});

test('theSelectedMetricStaysSelected', async () => {
  const user = await mounted();
  await user.click(metricRow('Second'));

  await user.click(hideButton());

  expect(headingText()).toBe('Second');

  await user.click(showButton());

  expect(metricRow('Second').getAttribute('aria-selected')).toBe('true');
});

test('focusMovesFromACardToTheButtonWhenTheRailIsHidden', async () => {
  const user = await mounted();
  await user.click(metricRow('Second'));

  await pressShortcut(user);

  expect(document.activeElement).toBe(showButton());
});

test('aHiddenRailStaysHiddenAfterAReload', async () => {
  await (await mounted()).click(hideButton());

  const user = renderAgain();
  await screen.findByRole('button', { name: 'Show metrics' });

  expect(cards()).toHaveLength(0);

  await user.click(showButton());
  renderAgain();

  expect(await screen.findAllByRole('option')).toHaveLength(2);
});

test('theChoiceAppliesToEveryMetricGroup', async () => {
  const user = renderApp({ dashboard: twoGroups });
  await user.click(await screen.findByRole('button', { name: /^Pull requests/ }));
  await screen.findAllByRole('option');
  await user.click(hideButton());

  await user.click(screen.getByRole('tab', { name: 'Git' }));
  await screen.findByRole('heading', { level: 1, name: 'commits' });

  expect(cards()).toHaveLength(0);
});

test('thereIsNoButtonAndNoShortcutWithoutARail', async () => {
  const user = renderApp({ dashboard: twoGroups });
  const group = await screen.findByRole('button', { name: /^Pull requests/ });

  expect(anyRailButton()).toBeNull();

  await pressShortcut(user);
  await user.click(group);

  expect(await screen.findAllByRole('option')).toHaveLength(2);
});

test('aHiddenRailShowsNoPlaceholdersWhileLoading', async () => {
  localStorage.setItem('fluxion.rail', 'hidden');

  renderApp({ dashboard: { result: byGroup({ pr: () => pending<never>().promise }) } });
  await screen.findByTestId('loading-layer');

  expect(screen.queryAllByTestId('metric-placeholder')).toHaveLength(0);
  expect(showButton()).toBeDefined();
});

test('anUnreadableSavedChoiceMeansShown', async () => {
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });

  await mounted();
  read.mockRestore();

  expect(cards()).toHaveLength(2);
});

test('keepingAZoomedRangeWithAHiddenRailPutsFocusOnTheButton', async () => {
  localStorage.setItem('fluxion.rail', 'hidden');
  const user = renderApp({ dashboard: oneGroup });
  await screen.findByRole('heading', { level: 1 });
  await dragAcrossTheChart(user);

  await user.click(await screen.findByRole('button', { name: 'Keep this range' }));

  expect(document.activeElement).toBe(showButton());
});

describe('on a narrow screen', () => {
  test('theRailIsShownAndTheSavedChoiceIsLeftAlone', async () => {
    localStorage.setItem('fluxion.rail', 'hidden');
    screenWidth(true);
    const user = await mounted();

    await pressShortcut(user);

    expect(cards()).toHaveLength(2);
    expect(anyRailButton()).toBeNull();
    expect(localStorage.getItem('fluxion.rail')).toBe('hidden');
  });
});
