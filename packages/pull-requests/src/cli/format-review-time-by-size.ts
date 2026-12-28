import type { PullRequestMetricResult, ReviewTimeBySize, SizeBin } from '#src/domain/index.ts';
import { columns, type Query } from '@fluxion/insight/cli';
import { durationCells } from '#src/cli/format-durations.ts';
import { headerLines } from '#src/cli/format-header.ts';

const HEADING = ['lines', 'n', 'waiting median', 'waiting p90', 'total median', 'total p90'];

type ReviewTimeBySizeResult = PullRequestMetricResult & { reviewTimeBySize: ReviewTimeBySize };

function binLabel({ lower, upper }: SizeBin): string {
  if (upper === undefined) return `${lower}+`;
  return lower === 0 ? `<${upper}` : `${lower}-${upper - 1}`;
}

function cellsOf(bin: SizeBin): string[] {
  const { n, waiting, total, lowSample } = bin;
  return [binLabel(bin), String(n), ...durationCells(waiting, lowSample), ...durationCells(total, lowSample)];
}

export function hasReviewTimeBySize(result: PullRequestMetricResult): result is ReviewTimeBySizeResult {
  return result.reviewTimeBySize !== undefined;
}

export function formatReviewTimeBySizeTable(result: ReviewTimeBySizeResult): string {
  const { bins, partial } = result.reviewTimeBySize;
  const note = partial ? 'partial (migration)\n' : '';
  return `${headerLines(result)}${note}${columns([HEADING, ...bins.map(cellsOf)])}`;
}

export function formatReviewTimeBySizeJson(
  query: Query,
  { reviewTimeBySize, range, unit, workSchedule, migration, damaged }: ReviewTimeBySizeResult,
): string {
  const json = {
    ...query,
    range,
    ...(unit ? { unit } : {}),
    ...(workSchedule ? { workSchedule } : {}),
    ...(migration ? { migration } : {}),
    ...(damaged ? { damaged } : {}),
    ...reviewTimeBySize,
  };
  return `${JSON.stringify(json, null, 2)}\n`;
}
