import type { CalendarHeatmap } from '@fluxion/pull-requests';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CalendarHeatmapFigure } from '@fluxion/pull-requests/web';

const WEEKDAYS: CalendarHeatmap['weekdays'] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function heatmap(overrides: Partial<CalendarHeatmap> = {}): CalendarHeatmap {
  const dates = ['2026-02-04', '2026-02-05', '2026-02-06', '2026-02-07', '2026-02-08', '2026-02-09', '2026-02-10'];
  const counts = [0, 3, 1, 0, 0, 5, 2];
  return {
    weekdays: WEEKDAYS,
    cells: dates.map((date, index) => ({ date, count: counts[index] ?? 0 })),
    first: '2026-02-04',
    last: '2026-02-10',
    holidays: [],
    thresholds: [1, 2, 3, 5],
    outside: 0,
    total: 11,
    timeZone: 'UTC',
    ...overrides,
  };
}

function figure(overrides: Partial<CalendarHeatmap> = {}): string {
  return renderToStaticMarkup(<CalendarHeatmapFigure heatmap={heatmap(overrides)} />);
}

function attributes(markup: string, className: string, attribute: string): string[] {
  return [...markup.matchAll(new RegExp(`<div class="${className}[^"]*"[^>]*?${attribute}="([^"]*)"`, 'g'))].map(
    (match) => match[1] ?? '',
  );
}

function texts(markup: string, className: string): string[] {
  return [...markup.matchAll(new RegExp(`<(\\w+) class="${className}[^"]*"[^>]*>(.*?)</\\1>`, 'g'))].map((match) =>
    (match[2] ?? '').replace(/<[^>]*>/g, '').trim(),
  );
}

test('eachDateIsACellWithItsDateAndCountInTheTooltip', () => {
  expect(attributes(figure(), 'calendar-cell', 'aria-label')).toEqual([
    'Wed, Feb 4, 2026 · 0 PRs',
    'Thu, Feb 5, 2026 · 3 PRs',
    'Fri, Feb 6, 2026 · 1 PR',
    'Sat, Feb 7, 2026 · 0 PRs',
    'Sun, Feb 8, 2026 · 0 PRs',
    'Mon, Feb 9, 2026 · 5 PRs',
    'Tue, Feb 10, 2026 · 2 PRs',
  ]);
});

test('theGridHasWeekdayRowsStartingOnMondayAndOneColumnPerWeek', () => {
  const markup = figure();

  expect(texts(markup, 'calendar-day')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  expect(markup).toContain('--weeks:2');
});

test('datesBeforeTheRangeAndAfterTodayAreEmptyCellsNotZero', () => {
  const markup = figure();

  expect(markup.match(/class="calendar-cell empty"/g)).toHaveLength(7);
});

test('aHiddenWeekdayIsNotDrawn', () => {
  const markup = figure({
    weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'],
    cells: [
      { date: '2026-02-05', count: 1 },
      { date: '2026-02-06', count: 0 },
    ],
    first: '2026-02-05',
    last: '2026-02-06',
    total: 1,
  });

  expect(texts(markup, 'calendar-day')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  expect(markup).not.toContain('Sat');
});

test('monthLabelsStandAboveTheFirstColumnOfEachMonth', () => {
  const markup = figure({
    cells: [
      { date: '2026-02-25', count: 1 },
      { date: '2026-03-02', count: 1 },
    ],
    first: '2026-02-25',
    last: '2026-03-02',
  });

  expect(texts(markup, 'calendar-month')).toEqual(['Feb', 'Mar']);
});

test('aZeroDateHasItsOwnShadeAndTheOtherDatesStepUpTheRamp', () => {
  const levels = attributes(figure(), 'calendar-cell', 'data-level');

  expect(levels).toEqual(['0', '3', '1', '0', '0', '4', '2']);
});

test('theLegendNamesTheCountRangeOfEachShade', () => {
  expect(texts(figure(), 'calendar-legend-label')).toEqual(['0', '1', '2', '3', '4–5']);
});

test('theNoteSaysHowManyMergedPrsFellOutsideWorkingDays', () => {
  expect(texts(figure({ outside: 2, total: 13 }), 'calendar-outside')).toEqual([
    '2 of 13 merged PRs were merged outside working days and are not shown.',
  ]);
});

test('theNoteSaysEverythingIsShownWhenNothingFellOutside', () => {
  expect(texts(figure(), 'calendar-outside')).toEqual(['All 11 merged PRs are shown.']);
});

test('aJanuaryOfALaterYearIsLabelledAgain', () => {
  const markup = figure({
    cells: [
      { date: '2025-01-06', count: 1 },
      { date: '2026-01-05', count: 1 },
    ],
    first: '2025-01-06',
    last: '2026-01-05',
  });

  expect(texts(markup, 'calendar-month')).toEqual(['Jan', 'Jan']);
});

const WITH_HOLIDAY: Partial<CalendarHeatmap> = {
  cells: [{ date: '2026-02-05', count: 0 }],
  holidays: ['2026-02-06'],
  first: '2026-02-05',
  last: '2026-02-06',
};

test('aHolidayIsACellLabelledHoliday', () => {
  expect(attributes(figure(WITH_HOLIDAY), 'calendar-cell', 'aria-label')).toEqual([
    'Thu, Feb 5, 2026 · 0 PRs',
    'Fri, Feb 6, 2026 · Holiday',
  ]);
});

test('aHolidayLooksDifferentFromADayWithoutMerges', () => {
  expect(figure(WITH_HOLIDAY).match(/class="calendar-cell holiday"/g)).toHaveLength(1);
});

test('theLegendNamesTheHolidayShadeWhenAHolidayIsDrawn', () => {
  expect(texts(figure(WITH_HOLIDAY), 'calendar-legend-label')).toContain('Holiday');
});

test('aMonthStartingWithAHolidayIsLabelledAboveItsFirstWeek', () => {
  const markup = figure({ cells: [], holidays: ['2026-05-01'], first: '2026-05-01', last: '2026-05-01' });

  expect(texts(markup, 'calendar-month')).toEqual(['May']);
});
