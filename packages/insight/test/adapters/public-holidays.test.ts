import { expect, test } from 'vitest';
import { bundledPublicHolidays } from '#src/adapters/public-holidays.ts';

const holidays = bundledPublicHolidays();

test('aNationwideHolidayIsAPublicHoliday', () => {
  expect(holidays.isPublicHoliday('DE', '2024-05-01')).toBe(true);
  expect(holidays.isPublicHoliday('DE', '2024-05-02')).toBe(false);
});

test('aRegionalHolidayCountsOnlyWithItsRegion', () => {
  expect(holidays.isPublicHoliday('DE', '2024-01-06')).toBe(false);
  expect(holidays.isPublicHoliday('DE-BY', '2024-01-06')).toBe(true);
});

test('aSubstituteDayIsAPublicHoliday', () => {
  expect(holidays.isPublicHoliday('GB', '2022-12-27')).toBe(true);
});

test('anObservanceIsNotAPublicHoliday', () => {
  expect(holidays.isPublicHoliday('DE', '2024-02-12')).toBe(false);
});

test('aHolidayStartingPartwayThroughADayIsIgnored', () => {
  expect(holidays.isPublicHoliday('IS', '2024-12-24')).toBe(false);
});

test('everyDayOfAHolidayOfSeveralDaysCounts', () => {
  expect(holidays.isPublicHoliday('TR', '2024-06-18')).toBe(true);
  expect(holidays.isPublicHoliday('TR', '2024-06-20')).toBe(false);
});

test('aHolidayReachingIntoTheNextYearCountsThere', () => {
  expect(holidays.isPublicHoliday('SZ', '2025-01-02')).toBe(true);
});

test('aHolidayStartingAtSunsetCountsOnItsNamedDateOnly', () => {
  expect(holidays.isPublicHoliday('IL', '2024-10-03')).toBe(true);
  expect(holidays.isPublicHoliday('IL', '2024-10-02')).toBe(false);
});

test('knowsCountriesAndTheirRegions', () => {
  const codes = ['PL', 'DE', 'DE-BY', 'XX', 'DE-XX', 'PL-XX', 'DE-BY-A', 'constructor', ''];

  expect(codes.filter((code) => holidays.knows(code))).toEqual(['PL', 'DE', 'DE-BY']);
});
