import { InMemoryPublicHolidays } from '@fluxion/insight';
import { Account, InMemoryPullRequestSource, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const JOB = ['--work-days', 'mon-fri', '--work-hours', '08:00-16:00', '--timezone', 'UTC'];
const OUTSIDE = [...JOB, '--outside-work-hours'];

interface Timeline {
  ready: string;
  reviewed?: string;
  merged: string;
}

function pullRequestOf({ ready, reviewed, merged }: Timeline): PullRequestActivity {
  const review = { actor: new Account('bob', false), at: reviewed ?? merged, hasBody: false };
  return {
    ...mergedOn('2026-03-09', 7),
    createdAt: ready,
    mergedAt: merged,
    reviews: reviewed ? [review] : [],
  };
}

async function run(timeline: Timeline, args: string[]) {
  const source = new InMemoryPullRequestSource();
  source.set(web, [pullRequestOf(timeline)]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const publicHolidays = new InMemoryPublicHolidays({ PL: ['2026-11-11'] });
  return outcomeOf(composeCli(adaptersOver({ pullRequests: source, repositories, publicHolidays })), args);
}

async function reviewHours(timeline: Timeline, flags: string[] = OUTSIDE) {
  const { stdout } = await run(timeline, ['pr', 'explain', '7', '--json', ...flags]);
  const { values } = JSON.parse(stdout) as { values: { metric: string; value?: number }[] };
  const valueOf = (metric: string) => values.find((entry) => entry.metric === metric)?.value;
  return { waiting: valueOf('reviewWaitingTime'), total: valueOf('totalReviewTime') };
}

const MARCH = ['--since', '2026-03-01', '--until', '2026-03-31'];

test('countsTheTimeBeforeAndAfterTheJobAndTheWholeWeekendFromAFriday', async () => {
  const hours = await reviewHours({
    ready: '2026-03-06T00:00:00Z',
    reviewed: '2026-03-09T20:00:00Z',
    merged: '2026-03-10T00:00:00Z',
  });

  expect(hours).toEqual({ waiting: 16 + 48 + 12, total: 16 + 48 + 16 });
});

test('countsAnOwnDayOffInFull', async () => {
  const timeline = { ready: '2026-03-09T00:00:00Z', merged: '2026-03-10T00:00:00Z' };

  const hours = await reviewHours(timeline, [...OUTSIDE, '--holidays', '2026-03-09']);

  expect(hours.total).toBe(24);
});

test('countsAPublicHolidayInFull', async () => {
  const timeline = { ready: '2026-11-11T00:00:00Z', merged: '2026-11-12T00:00:00Z' };

  const hours = await reviewHours(timeline, [...OUTSIDE, '--holiday-country', 'PL']);

  expect(hours.total).toBe(24);
});

test('anActivityDuringTheJobCountsAsTheEndOfTheLastCountedTimeBeforeIt', async () => {
  const hours = await reviewHours({
    ready: '2026-03-09T07:00:00Z',
    reviewed: '2026-03-09T12:00:00Z',
    merged: '2026-03-09T15:00:00Z',
  });

  expect(hours).toEqual({ waiting: 1, total: 1 });
});

async function mergedWithinDay(merged: string) {
  const args = ['pr', 'mergedWithinDay', 'share', 'monthly', ...MARCH, ...OUTSIDE];
  return (await run({ ready: '2026-03-09T00:00:00Z', merged }, args)).stdout;
}

test('mergedWithinADayUsesADayOfTwentyFourHoursMinusTheWorkingHours', async () => {
  expect(await mergedWithinDay('2026-03-10T00:00:00Z')).toContain('2026-03  100.0% (low n)');
  expect(await mergedWithinDay('2026-03-10T01:00:00Z')).toContain('2026-03  0.0% (low n)');
});

test('theTableAndTheJsonSayTimeWasCountedOutsideTheSchedule', async () => {
  const timeline = { ready: '2026-03-09T00:00:00Z', merged: '2026-03-10T00:00:00Z' };
  const query = ['pr', 'totalReviewTime', 'median', 'monthly', ...MARCH, ...OUTSIDE];

  const table = await run(timeline, query);
  const json = await run(timeline, [...query, '--json']);

  expect(table.stdout.split('\n')[0]).toBe('counting outside mon,tue,wed,thu,fri 08:00-16:00 UTC');
  expect(JSON.parse(json.stdout)).toMatchObject({ workSchedule: { outsideHours: true } });
});

test('explainSaysTimeWasCountedOutsideTheSchedule', async () => {
  const timeline = { ready: '2026-03-09T00:00:00Z', reviewed: '2026-03-09T01:00:00Z', merged: '2026-03-10T00:00:00Z' };

  const { stdout } = await run(timeline, ['pr', 'explain', '7', ...OUTSIDE]);

  expect(stdout).toContain('counting outside mon,tue,wed,thu,fri 08:00-16:00 UTC');
  expect(stdout).toContain('first response after  1 h (outside hours)');
  expect(stdout).toContain('16 hours (outside hours)');
  expect(stdout).not.toContain('working time');
});
