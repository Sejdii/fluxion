import type { WorkSchedule } from '@fluxion/insight';
import type { Dashboard, PullRequestMetricPanel } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';
import { mountApp, mountDashboard } from '#test/dom/mount-app.tsx';
import { applyButton, openSettings } from '#test/dom/settings-panel.ts';
import { textsIn } from '#test/dom/texts.ts';
import { byGroup } from '#test/fake-source.ts';

const nineToFive: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};
const HOLIDAY = '2026-03-09';

const binCounts = [0, 1, 1, 0, 0, 3];
const binEdges = [0, 1, 4, 8, 16, 40];
const panels: PullRequestMetricPanel[] = [
  {
    kind: 'distribution',
    distribution: {
      n: 5,
      bins: binCounts.map((count, index) => {
        const upper = binEdges[index + 1];
        return { lower: binEdges[index]!, ...(upper === undefined ? {} : { upper }), count };
      }),
    },
  },
];

function waiting(median: number, p90: number) {
  return aDashboardMetric({
    ...presented('reviewWaitingTime', { name: 'Review waiting time' }),
    unit: 'hours',
    rows: [aDashboardRow({ period: '2026-10', n: 5, values: { median, p90 } })],
    singleValue: aSummary({ n: 5, values: { median, p90 } }),
    trend: aTrend({
      verdict: 'rising',
      first: { periods: ['2026-01'], value: 20 },
      last: { periods: ['2026-06'], value: 40 },
    }),
    panels,
  });
}

async function showing(overrides: Partial<Dashboard> = {}, median = 40, p90 = 100) {
  return mountDashboard({ metrics: [waiting(median, p90)], ...overrides });
}

const inWorkingTime = (median?: number, p90?: number) => showing({ workSchedule: nineToFive }, median, p90);

const textOf = (selector: string) => document.querySelector(selector)!.textContent;

const stat = (label: string) => screen.getByRole('group', { name: label }).textContent;

const distribution = () => screen.getByRole('figure', { name: 'Distribution of review waiting time' });

test('withAWorkScheduleTheHeroShowsTheRangeInWorkingDays', async () => {
  await inWorkingTime();

  expect(textOf('.hero .range-value')).toBe('5.0d');
});

test('withAWorkScheduleTheStripShowsTheP90InWorkingDays', async () => {
  await inWorkingTime();

  expect(stat('p90')).toBe('p9012.5d');
});

test('withAWorkScheduleADurationBelowTwoWorkingDaysStaysInHours', async () => {
  await inWorkingTime(12);

  expect(textOf('.hero .range-value')).toBe('12h');
});

test('withAWorkScheduleTheDataTableShowsWorkingDays', async () => {
  const user = await inWorkingTime();

  await user.click(screen.getByRole('button', { name: 'View data' }));

  const lastRow = within(screen.getByRole('table')).getAllByRole('row').at(-1)!;
  expect(
    within(lastRow)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['2026-10', '5', '5.0d', '12.5d']);
});

test('withAWorkScheduleTheChartTooltipShowsWorkingDays', async () => {
  const user = await inWorkingTime();

  await user.hover([...document.querySelectorAll('.chart svg rect[fill="transparent"]')].at(-1)!);

  expect(screen.getByRole('tooltip').textContent).toContain('Median 5.0d');
});

test('withAWorkScheduleTheYAxisStepsInWholeWorkingDays', async () => {
  await inWorkingTime();

  expect(textsIn(document.body, '.chart .axis.y')).toEqual(['0', '2d', '4d', '6d']);
});

test('withAWorkScheduleTheTrendEndsInTheHeroShowWorkingDays', async () => {
  await inWorkingTime();

  expect(textOf('.hero .from-to')).toMatch(/2\.5d → .*5\.0d$/);
});

test('withAWorkScheduleTheDistributionLabelsItsBinsInWorkingDays', async () => {
  await inWorkingTime();

  expect(textsIn(distribution(), '.axis.x')).toEqual(['<1h', '1–4h', '4h–1d', '1–2d', '2–5d', '>5d']);
});

test('withoutAWorkScheduleADurationBelowFortyEightHoursStaysInHours', async () => {
  await showing();

  expect(textOf('.hero .range-value')).toBe('40h');
});

test('withoutAWorkScheduleADayStaysTwentyFourHours', async () => {
  await showing();

  expect(stat('p90')).toBe('p904.2d');
});

async function inSettings(stored: WorkSchedule = nineToFive) {
  localStorage.setItem('fluxion.workSchedule', JSON.stringify(stored));
  const requested: GroupQuery['workSchedule'][] = [];
  const user = await mountApp({
    dashboard: {
      holidayCountries: async () => [{ code: 'DE', name: 'Germany' }],
      holidayRegions: async () => [{ code: 'DE-BY', name: 'Bayern' }],
      result: byGroup({
        pr: async ({ workSchedule }) => {
          requested.push(workSchedule);
          return aDashboard({
            metrics: [waiting(40, 100)],
            ...(workSchedule && workSchedule !== 'off' ? { workSchedule } : {}),
          });
        },
      }),
    },
  });
  await openSettings(user);
  return { user, requested };
}

const scheduleLine = () => screen.getByText(/^working time:/).textContent;

test('aHolidayAddedInSettingsIsRequestedAndShownInTheScheduleLine', async () => {
  const { user, requested } = await inSettings();

  await user.type(screen.getByLabelText('Holiday date'), HOLIDAY);
  await user.click(screen.getByRole('button', { name: 'Add holiday' }));
  await user.click(applyButton());

  expect(await screen.findByText(new RegExp(`holidays ${HOLIDAY}`))).toBeDefined();
  expect(requested.at(-1)).toEqual({ ...nineToFive, holidays: [HOLIDAY] });
});

test('enterInTheHolidayDateAddsTheHoliday', async () => {
  const { user } = await inSettings();

  await user.type(screen.getByLabelText('Holiday date'), `${HOLIDAY}{Enter}`);

  expect(screen.getByRole('button', { name: `Remove holiday ${HOLIDAY}` })).toBeDefined();
});

test('aHolidayRemovedInSettingsIsNoLongerRequested', async () => {
  const { user, requested } = await inSettings({ ...nineToFive, holidays: [HOLIDAY] });

  await user.click(screen.getByRole('button', { name: `Remove holiday ${HOLIDAY}` }));
  await user.click(applyButton());

  await expect.poll(scheduleLine).not.toContain('holidays');
  expect(requested.at(-1)).toEqual(nineToFive);
});

test('aCountryAndRegionChosenInSettingsAreShownInTheScheduleLine', async () => {
  const { user } = await inSettings();

  await screen.findByRole('option', { name: 'Germany' });
  await user.selectOptions(screen.getByLabelText('Country'), 'DE');
  await screen.findByRole('option', { name: 'Bayern' });
  await user.selectOptions(screen.getByLabelText('Region'), 'DE-BY');
  await user.click(applyButton());

  expect(await screen.findByText(/public holidays DE-BY/)).toBeDefined();
});
