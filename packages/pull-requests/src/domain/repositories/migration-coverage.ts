import type { Coverage } from '@fluxion/insight';
import { dayCount, type DateRange, overlapOf } from '@fluxion/insight';
import type { RepositoryHistory } from '#src/domain/repositories/migration.ts';

function gapDaysIn(history: RepositoryHistory, span: DateRange): number {
  return history.gaps
    .map((gap) => overlapOf(span, gap))
    .reduce((days, overlap) => days + (overlap ? dayCount(overlap) : 0), 0);
}

export function coverageOf(histories: RepositoryHistory[], span: DateRange): Coverage {
  const gapDays = histories.map((history) => gapDaysIn(history, span));
  if (!gapDays.some((days) => days > 0)) return {};
  const gap: Coverage = { partial: true, migrationGap: true };
  return gapDays.every((days) => days === dayCount(span)) ? { ...gap, noCountedDays: true } : gap;
}
