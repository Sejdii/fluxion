import { calendarOf } from '#test/domain/calendar-of.ts';
import { expect, test } from 'vitest';
import { bucketsOf, countedDays, parseWorkSchedule, type Bucketing } from '#src/domain/index.ts';

const NOW = new Date('2026-05-20T10:00:00Z');
const WEEKDAYS_ONLY = calendarOf(parseWorkSchedule({ timeZone: 'UTC' }));

type TestBucketing = Omit<Bucketing, 'calendar'> & { calendar?: Bucketing['calendar'] };

function bucketed(bucketing: TestBucketing, instants: string[] = []) {
  return bucketsOf({ calendar: calendarOf(), ...bucketing }, instants, NOW, (instant) => instant);
}

function labels(bucketing: TestBucketing): string[] {
  return bucketed(bucketing).map((bucket) => bucket.label);
}

test.each([
  ['daily', '2026-05-18', ['2026-05-18', '2026-05-19', '2026-05-20']],
  ['weekly', '2026-05-07', ['2026-05-04', '2026-05-11', '2026-05-18']],
  ['monthly', '2026-03-15', ['2026-03', '2026-04', '2026-05']],
  ['yearly', '2025-03-15', ['2025', '2026']],
] as const)('%sPeriodsAreLabelledByTheirStart', (period, since, expected) => {
  expect(labels({ period, range: { since, until: '2026-05-20' } })).toEqual(expected);
});

test('sprintPeriodsFollowTheCadence', () => {
  const sprint = { start: '2026-05-04', end: '2026-05-15' };
  const range = { since: '2026-04-27', until: '2026-05-20' };

  expect(labels({ period: 'sprint', sprint, range })).toEqual(['2026-04-20', '2026-05-04', '2026-05-18']);
});

test('aPeriodCutByTheRangeIsNotWholeAndTheCurrentOneIsInProgress', () => {
  const buckets = bucketed({ period: 'weekly', range: { since: '2026-05-07', until: '2026-05-20' } });

  expect(buckets.map(({ whole, inProgress }) => ({ whole, inProgress }))).toEqual([
    { whole: false, inProgress: false },
    { whole: true, inProgress: false },
    { whole: false, inProgress: true },
  ]);
});

test('anItemOfANonWorkingDayBelongsToTheWorkingDayBefore', () => {
  const range = { since: '2026-05-15', until: '2026-05-18' };

  const buckets = bucketed({ period: 'daily', range, calendar: WEEKDAYS_ONLY }, ['2026-05-16T12:00:00Z']);

  expect(buckets.map(({ items, covers }) => ({ items, covers }))).toEqual([
    { items: ['2026-05-16T12:00:00Z'], covers: { since: '2026-05-15', until: '2026-05-17' } },
    { items: [], covers: { since: '2026-05-18', until: '2026-05-18' } },
  ]);
});

test('anItemBeforeTheFirstWorkingDayBelongsToIt', () => {
  const range = { since: '2026-05-16', until: '2026-05-18' };

  const [first] = bucketed({ period: 'daily', range, calendar: WEEKDAYS_ONLY }, ['2026-05-16T12:00:00Z']);

  expect(first?.items).toEqual(['2026-05-16T12:00:00Z']);
});

test('theOverallPeriodIsOneBucketWithEveryItem', () => {
  const range = { since: '2026-05-01', until: '2026-05-20' };

  const buckets = bucketed({ period: 'overall', range }, ['2026-05-02T00:00:00Z']);

  expect(buckets).toEqual([
    { label: 'overall', items: ['2026-05-02T00:00:00Z'], span: range, covers: range, inProgress: false, whole: true },
  ]);
});

test('countedDaysStopAtToday', () => {
  expect(countedDays({ since: '2026-05-15', until: '2026-05-31' }, '2026-05-20', calendarOf())).toBe(6);
});

test('countedDaysAreTheWorkingDaysOfASchedule', () => {
  expect(countedDays({ since: '2026-05-15', until: '2026-05-18' }, '2026-05-20', WEEKDAYS_ONLY)).toBe(2);
});
