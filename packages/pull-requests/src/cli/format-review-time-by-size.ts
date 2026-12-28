import type { PullRequestMetricResult, ReviewTimeBySize, SizeBin } from '#src/domain/index.ts';
import { columns, type Query } from '@fluxion/insight/cli';
import { medianP90Cells } from '#src/cli/format-median-p90.ts';
import { headerLines } from '#src/cli/format-header.ts';
import { formatReadingJson } from '#src/cli/format-reading-json.ts';

const HEADING = ['lines', 'n', 'waiting median', 'waiting p90', 'total median', 'total p90'];

type ReviewTimeBySizeResult = PullRequestMetricResult & { reviewTimeBySize: ReviewTimeBySize };

function binLabel({ lower, upper }: SizeBin): string {
  if (upper === undefined) return `${lower}+`;
  return lower === 0 ? `<${upper}` : `${lower}-${upper - 1}`;
}

function cellsOf(bin: SizeBin): string[] {
  const { n, waiting, total, lowSample } = bin;
  return [
    binLabel(bin),
    String(n),
    ...medianP90Cells(waiting, lowSample, 'hours'),
    ...medianP90Cells(total, lowSample, 'hours'),
  ];
}

export function hasReviewTimeBySize(result: PullRequestMetricResult): result is ReviewTimeBySizeResult {
  return result.reviewTimeBySize !== undefined;
}

export function formatReviewTimeBySizeTable(result: ReviewTimeBySizeResult): string {
  const { bins, partial } = result.reviewTimeBySize;
  const note = partial ? 'partial (migration)\n' : '';
  return `${headerLines(result)}${note}${columns([HEADING, ...bins.map(cellsOf)])}`;
}

export function formatReviewTimeBySizeJson(query: Query, result: ReviewTimeBySizeResult): string {
  return formatReadingJson(query, result, result.reviewTimeBySize);
}
