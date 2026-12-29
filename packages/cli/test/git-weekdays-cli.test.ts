import type { GitMetricResult, WeekdayRates } from '@fluxion/git-history';
import { expect, test } from 'vitest';
import { runWithMetricResult } from '#test/cli-metric.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

const days: WeekdayRates['days'] = [
  { weekday: 'mon', dayCount: 8, total: 12, dailyRate: 1.5 },
  { weekday: 'tue', dayCount: 8, total: 0, dailyRate: 0 },
  { weekday: 'wed', dayCount: 0, total: 0 },
];

const weekdayRates: WeekdayRates = { days };
const range = { since: '2026-01-01', until: '2026-02-28' };
const result: GitMetricResult = { range, unit: 'commits/day', rows: [], weekdayRates };
const query = ['git', 'commits', 'weekdays', 'overall'];

const table = [
  'weekday  commits (commits/day)  total  days',
  'Mon      1.50                   12     8',
  'Tue      0.00                   0      8',
  'Wed      -                      0      0',
  '',
].join('\n');

test('printsTheDailyRateTotalAndNumberOfDaysOfEachWeekday', async () => {
  const outcome = await runWithMetricResult(result, query);

  expect(outcome).toMatchObject({ code: 0, stderr: '', stdout: table });
});

test('theNonWorkingCountAppearsAboveTheTable', async () => {
  const outcome = await runWithMetricResult({ ...result, weekdayRates: { ...weekdayRates, nonWorking: 3 } }, query);

  expect(outcome.stdout).toContain('commits left out, committed on a non-working day: 3\nweekday');
});

test('jsonCarriesTheWeekdaysInPlaceOfRows', async () => {
  const outcome = await runWithMetricResult(result, [...query, '--json']);

  expect(JSON.parse(outcome.stdout)).toEqual({
    metric: 'commits',
    statistic: 'weekdays',
    period: 'overall',
    range,
    unit: 'commits/day',
    days,
  });
});

test('helpListsWeekdaysForCommits', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', '--help']);

  expect(outcome.stdout).toMatch(/\n {2}commits\s+Commits .*statistics: total, perDay, weekdays\)/);
});

const lines: GitMetricResult = { ...result, unit: 'lines/day', weekdayRates: { days, nonWorking: 40 } };
const linesQuery = ['git', 'linesChanged', 'weekdays', 'overall'];

test.each([
  { flags: [], name: 'linesChanged' },
  { flags: ['--part', 'changed'], name: 'linesChanged' },
  { flags: ['--part', 'added'], name: 'linesChanged[added]' },
  { flags: ['--part', 'deleted'], name: 'linesChanged[deleted]' },
])('theLinesTableNamesThePart $name $flags', async ({ flags, name }) => {
  const outcome = await runWithMetricResult(lines, [...linesQuery, ...flags]);

  expect(outcome.stdout).toContain(`weekday  ${name} (lines/day)  total  days\n`);
});

test('theLinesLeftOutAreStatedAboveTheTable', async () => {
  const outcome = await runWithMetricResult(lines, linesQuery);

  expect(outcome.stdout).toContain('lines left out, committed on a non-working day: 40\nweekday');
});

test('jsonCarriesThePartAndTheLinesOfEachWeekday', async () => {
  const outcome = await runWithMetricResult(lines, [...linesQuery, '--part', 'added', '--json']);

  expect(JSON.parse(outcome.stdout)).toMatchObject({
    metric: 'linesChanged',
    part: 'added',
    unit: 'lines/day',
    days,
    nonWorking: 40,
  });
});

test('helpListsWeekdaysForLinesChanged', async () => {
  const outcome = await outcomeOf(fakeDependencies(), ['git', '--help']);

  expect(outcome.stdout).toMatch(/\n {2}linesChanged\s+Lines added .*statistics: total, perDay, weekdays\)/);
});
