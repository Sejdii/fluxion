import { expect, test } from 'vitest';
import { applyChoice, countQueryString, defaultQuery, startingQuery, isDayPeriodAllowed, queryKey, queryString, snapToYears, yearChoices, yearRange, yearsOf, type Query } from '../src/query.js';
import { DEFAULT_LARGE_LOAD_THRESHOLD } from '../src/dashboard-settings.js';

import { calendarToday } from '../src/calendar-today.js';

const today = new Date('2026-11-22T15:00:00Z');
const MAX_MONTHS = 12;

function query(overrides: Partial<Query> = {}): Query {
  return { repos: ['app'], since: '2026-01-01', until: '2026-03-20', period: 'monthly', ...overrides };
}

test('defaultQueryCoversTheLastTwelveMonthsMonthlyFromTheStartingRepositories', () => {
  expect(defaultQuery(['app', 'api'], today)).toEqual({ repos: ['app', 'api'], since: '2025-12-01', until: '2026-11-22', period: 'monthly' });
});

test('defaultRangeIsTheSameWhateverThePeriodLaterBecomes', () => {
  const { since, until } = defaultQuery(['app'], today);

  expect(queryKey({ ...defaultQuery(['app'], today), period: 'weekly' })).toContain(`${since}|${until}`);
});

test('queryKeyIncludesRepositoriesRangeAndPeriod', () => {
  expect(queryKey(query())).toBe('app|2026-01-01|2026-03-20|monthly|server|auto|500');
});

test('queryKeyDiffersWhenOnlyThePeriodDiffers', () => {
  expect(queryKey(query({ period: 'weekly' }))).not.toBe(queryKey(query()));
});

test('queryStringSendsEveryPartOfTheQuery', () => {
  expect(queryString(query({ repos: ['a', 'b'] }), false)).toBe('repos=a%2Cb&since=2026-01-01&until=2026-03-20&period=monthly');
});

test('queryStringCanAskForARefresh', () => {
  expect(queryString(query(), true)).toContain('&refresh=true');
});

test('dayPeriodIsAllowedForExactlyTwelveMonths', () => {
  expect(isDayPeriodAllowed({ since: '2025-04-01', until: '2026-03-31' }, MAX_MONTHS)).toBe(true);
});

test('dayPeriodIsNotAllowedOverTwelveMonths', () => {
  expect(isDayPeriodAllowed({ since: '2025-03-31', until: '2026-03-31' }, MAX_MONTHS)).toBe(false);
});

test('applyingALongRangeFallsBackFromDayToWeek', () => {
  const applied = applyChoice(query({ period: 'daily', since: '2024-01-01' }), MAX_MONTHS, today);

  expect(applied.period).toBe('weekly');
});

test('applyingAShortRangeKeepsTheDayPeriod', () => {
  expect(applyChoice(query({ period: 'daily' }), MAX_MONTHS, today).period).toBe('daily');
});

test('queryKeyIgnoresTheOrderOfRepositories', () => {
  expect(queryKey(query({ repos: ['b', 'a'] }))).toBe(queryKey(query({ repos: ['a', 'b'] })));
});

test('yearRangeRunsFromTheFirstOfTheFromYearToTheEndOfTheToYear', () => {
  expect(yearRange(2020, 2022, today)).toEqual({ since: '2020-01-01', until: '2022-12-31' });
});

test('yearRangeEndsTodayWhenTheToYearIsTheCurrentYear', () => {
  expect(yearRange(2025, 2026, today)).toEqual({ since: '2025-01-01', until: '2026-11-22' });
});

test('aSingleYearIsAWholeYearRange', () => {
  expect(yearRange(2024, 2024, today)).toEqual({ since: '2024-01-01', until: '2024-12-31' });
});

test('snapToYearsCoversAPastRangeWithWholeYears', () => {
  expect(snapToYears({ since: '2021-03-10', until: '2023-02-01' }, today)).toEqual({ since: '2021-01-01', until: '2023-12-31' });
});

test('snapToYearsStopsAtTodayWhenTheRangeReachesTheCurrentYear', () => {
  expect(snapToYears({ since: '2025-12-01', until: '2026-11-22' }, today)).toEqual({ since: '2025-01-01', until: '2026-11-22' });
});

test('snapToYearsLeavesAWholeYearRangeUnchanged', () => {
  expect(snapToYears({ since: '2024-01-01', until: '2024-12-31' }, today)).toEqual({ since: '2024-01-01', until: '2024-12-31' });
});

test('yearChoicesRunFromTheEarliestSupportedYearToTheCurrentYear', () => {
  expect(yearChoices(today)).toEqual([2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
});

test('yearsOfReadsTheYearsOfAnyRange', () => {
  expect(yearsOf({ since: '2025-12-01', until: '2026-11-22' })).toEqual({ from: 2025, to: 2026 });
});

test('aRepositoryAtOrBelowTheLargeLoadThresholdStartsWithTheDefaultRangeAndNoNotice', () => {
  expect(startingQuery(['app'], today, DEFAULT_LARGE_LOAD_THRESHOLD)).toEqual({ query: defaultQuery(['app'], today), notice: null });
});

test('anUnknownCountStartsWithTheDefaultRangeAndNoNotice', () => {
  expect(startingQuery(['app'], today, null)).toEqual({ query: defaultQuery(['app'], today), notice: null });
});

test('aRepositoryAboveTheLargeLoadThresholdStartsWithTheLastThreeMonthsAndANoticeWithTheCount', () => {
  const starting = startingQuery(['app'], today, DEFAULT_LARGE_LOAD_THRESHOLD + 1);

  expect(starting.query).toEqual({ repos: ['app'], since: '2026-09-01', until: '2026-11-22', period: 'monthly' });
  expect(starting.notice).toContain(`${(DEFAULT_LARGE_LOAD_THRESHOLD + 1).toLocaleString('en-US')} merged PRs`);
});

test('countQueryStringSendsOnlyRepositoriesAndRange', () => {
  expect(countQueryString(query({ repos: ['a', 'b'] }))).toBe('repos=a%2Cb&since=2026-01-01&until=2026-03-20');
});

test('aCountAboveACustomThresholdStartsWithTheShorterRange', () => {
  expect(startingQuery(['app'], today, 11, 10).query).toEqual(defaultQuery(['app'], today, 3));
});

test('aCountWithinACustomThresholdStartsWithTheDefaultRange', () => {
  expect(startingQuery(['app'], today, 600, 600)).toEqual({ query: defaultQuery(['app'], today), notice: null });
});

test('queryStringSendsTheLargeLoadThreshold', () => {
  expect(new URLSearchParams(queryString(query({ largeLoadThreshold: 1500 }), false)).get('largeLoadThreshold')).toBe('1500');
});

test('queryKeyDiffersByLargeLoadThreshold', () => {
  expect(queryKey(query({ largeLoadThreshold: 1500 }))).not.toBe(queryKey(query()));
});

test('countQueryStringSendsTheWorkSchedule', () => {
  const workSchedule = { days: ['mon' as const], start: '09:00', end: '17:00', timeZone: 'Europe/Warsaw' };

  const params = new URLSearchParams(countQueryString(query({ workSchedule, compare: 'never' })));

  expect([params.get('timezone'), params.get('workDays'), params.get('compare')]).toEqual(['Europe/Warsaw', 'mon', null]);
});

test('countQueryStringSendsATurnedOffWorkSchedule', () => {
  expect(new URLSearchParams(countQueryString(query({ workSchedule: null }))).get('workSchedule')).toBe('off');
});

test('applyingAYearPeriodEndsTheCurrentYearOnToday', () => {
  const applied = applyChoice(query({ period: 'yearly', since: '2025-01-01', until: '2026-11-21' }), MAX_MONTHS, today);

  expect(applied).toMatchObject({ since: '2025-01-01', until: '2026-11-22' });
});

const newYearInWarsaw = new Date('2026-12-31T23:30:00Z');

test('yearChoicesFollowTodayInTheCalendarTimeZone', () => {
  expect(yearChoices(calendarToday(newYearInWarsaw, 'Europe/Warsaw')).at(-1)).toBe(2027);
});

test('theCurrentYearRunsToTodayInTheCalendarTimeZone', () => {
  const day = calendarToday(newYearInWarsaw, 'Europe/Warsaw');

  expect(yearRange(2027, 2027, day)).toEqual({ since: '2027-01-01', until: '2027-01-01' });
});
