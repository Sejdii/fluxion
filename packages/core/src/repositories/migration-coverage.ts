import { dayCount } from '../calendar/dates.js';
import type { RepositoryHistory } from './migration.js';
import type { DateRange } from '../calendar/date-range.js';
import { overlapOf } from '../calendar/read-window.js';

export interface Coverage {
  partial?: true;
  noCountedDays?: true;
}

function gapDaysIn(history: RepositoryHistory, span: DateRange): number {
  return history.gaps
    .map((gap) => overlapOf(span, gap))
    .reduce((days, overlap) => days + (overlap ? dayCount(overlap) : 0), 0);
}

export function coverageOf(histories: RepositoryHistory[], span: DateRange): Coverage {
  const gapDays = histories.map((history) => gapDaysIn(history, span));
  if (!gapDays.some((days) => days > 0)) return {};
  return gapDays.every((days) => days === dayCount(span)) ? { partial: true, noCountedDays: true } : { partial: true };
}
