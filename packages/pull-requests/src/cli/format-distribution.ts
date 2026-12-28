import type { Distribution, DistributionBin, PullRequestMetricResult } from '#src/domain/index.ts';
import { columns, type Query } from '@fluxion/insight/cli';
import { headerLines } from '#src/cli/format-header.ts';

const NO_SHARE = '-';
const PERCENT = 100;

type DistributionResult = PullRequestMetricResult & { distribution: Distribution };

function binLabel({ lower, upper }: DistributionBin): string {
  return upper === undefined ? `${lower}h+` : `${lower}-${upper}h`;
}

function shareCell(count: number, n: number): string {
  return n === 0 ? NO_SHARE : `${Math.round((count / n) * PERCENT)}%`;
}

function flagLines({ lowSample, partial }: Distribution): string {
  return [...(lowSample ? ['(low n)'] : []), ...(partial ? ['partial (migration)'] : [])]
    .map((note) => `${note}\n`)
    .join('');
}

export function hasDistribution(result: PullRequestMetricResult): result is DistributionResult {
  return result.distribution !== undefined;
}

export function formatDistributionTable(result: DistributionResult): string {
  const { distribution } = result;
  const rows = distribution.bins.map((bin) => [binLabel(bin), String(bin.count), shareCell(bin.count, distribution.n)]);
  return `${headerLines(result)}${flagLines(distribution)}${columns([['bin', 'n', 'share'], ...rows])}`;
}

export function formatDistributionJson(
  query: Query,
  { distribution, range, unit, workSchedule, migration }: DistributionResult,
): string {
  const { n, bins, lowSample, partial } = distribution;
  const json = {
    ...query,
    range,
    ...(unit ? { unit } : {}),
    ...(workSchedule ? { workSchedule } : {}),
    ...(migration ? { migration } : {}),
    n,
    bins: bins.map(({ lower, upper, count }) => ({ lower, upper, n: count })),
    ...(lowSample ? { lowSample } : {}),
    ...(partial ? { partial } : {}),
  };
  return `${JSON.stringify(json, null, 2)}\n`;
}
