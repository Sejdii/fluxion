import type { ReviewTimeMapPoint } from '@fluxion/pull-requests';

export function aMapPoint(overrides: Partial<ReviewTimeMapPoint> = {}): ReviewTimeMapPoint {
  const number = overrides.number ?? 1;
  return {
    repository: 'acme/app',
    number,
    url: `https://github.com/acme/app/pull/${number}`,
    period: '2026-10',
    waitingHours: 2,
    completionHours: 6,
    totalHours: 8,
    comments: 2,
    commentOffsets: [2, 5],
    ...overrides,
  };
}

export function anUnansweredMapPoint(overrides: Partial<ReviewTimeMapPoint> = {}): ReviewTimeMapPoint {
  const unanswered = aMapPoint({ totalHours: 2, comments: 0, commentOffsets: [], ...overrides });
  delete unanswered.completionHours;
  return unanswered;
}
