import type { ReviewTimeMap, ReviewTimeMapPoint } from '@fluxion/pull-requests';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { ReviewTimeMapFigure, Timeline } from '@fluxion/pull-requests/web';
import { CLOCK_DAY, workingDayOf } from '#src/working-day.ts';

const WORKING_DAY = workingDayOf({
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
});

function point(overrides: Partial<ReviewTimeMapPoint> = {}): ReviewTimeMapPoint {
  return {
    repository: 'acme/app',
    number: 1,
    url: 'https://github.com/acme/app/pull/1',
    period: '2026-10',
    waitingHours: 2,
    completionHours: 6,
    totalHours: 8,
    comments: 2,
    commentOffsets: [2, 5],
    ...overrides,
  };
}

function unansweredPoint(): ReviewTimeMapPoint {
  const unanswered = point({ totalHours: 2, commentOffsets: [] });
  delete unanswered.completionHours;
  return unanswered;
}

function mapOf(points: ReviewTimeMapPoint[]): ReviewTimeMap {
  return {
    points,
    median: { waiting: 2, completion: 6 },
    periodMedians: { '2026-10': { waiting: 2, completion: 6 }, '2026-11': { waiting: 1, completion: 3 } },
  };
}

function figure(points: ReviewTimeMapPoint[], period: string | null = null, day = CLOCK_DAY): string {
  return renderToStaticMarkup(<ReviewTimeMapFigure map={mapOf(points)} period={period} day={day} />);
}

function labels(markup: string): string[] {
  return [...markup.matchAll(/class="map-dot[^"]*"[^>]*aria-label="([^"]*)"/g)].map((match) => match[1] ?? '');
}

test('everyPullRequestIsOneDotNamedByItsRepositoryNumberAndTimes', () => {
  const markup = figure([
    point(),
    point({ number: 2, waitingHours: 1, completionHours: 3, totalHours: 4, comments: 1 }),
  ]);

  expect(labels(markup)).toEqual([
    'acme/app #1 · waiting 2.0h · completion 6.0h · total 8.0h · 2 comments',
    'acme/app #2 · waiting 1.0h · completion 3.0h · total 4.0h · 1 comment',
  ]);
});

test('onlyThePullRequestsOfTheChosenPeriodAreShown', () => {
  const markup = figure([point(), point({ number: 2, period: '2026-11' })], '2026-11');

  expect(labels(markup)).toHaveLength(1);
  expect(markup).toContain('Showing 2026-11 · 1 merged PR');
});

test('aPeriodWithNoPullRequestsSaysSoAndDrawsNoDots', () => {
  const markup = figure([point()], '2026-12');

  expect(markup).toContain('No merged PRs in 2026-12');
  expect(markup).not.toContain('<svg');
});

test('aPullRequestWithNoResponseIsHollowAndInTheLane', () => {
  const markup = figure([unansweredPoint()]);

  expect(markup).toMatch(/class="map-dot unanswered"/);
  expect(markup).toContain('completion no response');
});

test('aWorkingDayScheduleLabelsTheAxisInWorkingDays', () => {
  const markup = figure([point({ waitingHours: 16, completionHours: 40, totalHours: 56 })], null, WORKING_DAY);

  expect(markup).toMatch(/class="axis x"[^>]*>1d</);
  expect(markup).toMatch(/class="axis y"[^>]*>10d</);
});

test('theLegendNamesTheMediansOfThePullRequestsShown', () => {
  const markup = figure([point(), point({ number: 2, period: '2026-11' })], '2026-11');

  expect(markup).toContain('median waiting <b>1.0h</b>');
  expect(markup).toContain('median completion <b>3.0h</b>');
});

test('mediansThatCannotBeCalculatedDrawNoLineAndShowADash', () => {
  const map: ReviewTimeMap = { points: [unansweredPoint()], median: {}, periodMedians: {} };

  const markup = renderToStaticMarkup(<ReviewTimeMapFigure map={map} period={null} day={CLOCK_DAY} />);

  expect(markup).not.toContain('median-line');
  expect(markup).toContain('median completion <b>—</b>');
});

test('theTimelineLinksToThePullRequestAndTicksEachComment', () => {
  const markup = renderToStaticMarkup(<Timeline point={point()} day={CLOCK_DAY} />);

  expect(markup).toContain('href="https://github.com/acme/app/pull/1"');
  expect(markup.match(/class="timeline-tick"/g)).toHaveLength(2);
});

test('theTimelineOfAPullRequestWithNoResponseHasOnlyTheWaitingPart', () => {
  const markup = renderToStaticMarkup(<Timeline point={unansweredPoint()} day={CLOCK_DAY} />);

  expect(markup).toContain('timeline-part waiting');
  expect(markup).not.toContain('timeline-part completion');
});
