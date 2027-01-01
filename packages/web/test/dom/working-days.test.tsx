import type { WorkSchedule } from '@fluxion/insight';
import type { Dashboard, PullRequestMetricPanel } from '@fluxion/pull-requests';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';
import { tooltipOfTheLastPeriod } from '#test/dom/chart-tooltip.ts';
import { lastRowCells } from '#test/dom/data-table-cells.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';
import { textsIn } from '#test/dom/texts.ts';

const nineToFive: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};

const binEdges = [0, 1, 4, 8, 16, 40];
const panels: PullRequestMetricPanel[] = [
  {
    kind: 'distribution',
    distribution: {
      n: binEdges.length,
      bins: binEdges.map((lower, index) => {
        const upper = binEdges[index + 1];
        return { lower, ...(upper === undefined ? {} : { upper }), count: 1 };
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

const inWorkingTime = (median?: number, p90?: number) =>
  showing({ workSchedule: nineToFive, dayHours: 8 }, median, p90);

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

  expect(lastRowCells()).toEqual(['2026-10', '5', '5.0d', '12.5d']);
});

test('withAWorkScheduleTheChartTooltipShowsWorkingDays', async () => {
  const user = await inWorkingTime();

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).toContain('Median 5.0d');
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

const outsideJob = () => showing({ workSchedule: { ...nineToFive, outsideHours: true }, dayHours: 16 });

test('withOutsideHoursDurationsUseTheOutsideDayLength', async () => {
  await outsideJob();

  expect(textOf('.hero .range-value')).toBe('2.5d');
});

test('withOutsideHoursTheTopBarSaysWhatIsCounted', async () => {
  await outsideJob();

  expect(screen.getByRole('banner').textContent).toContain('counting outside Mon–Sun 09:00–17:00 (UTC)');
});

test('withOutsideHoursTheHeroSaysWhatIsCounted', async () => {
  await outsideJob();

  expect(textOf('.hero .working-hours')).toBe(' · outside hours');
});
