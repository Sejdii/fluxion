import type { Distribution, DistributionBin, MetricResult } from '@fluxion/core';
import { columns, migrationLines, scheduleLine } from './format-table.js';

const NO_SHARE = '-';
const PERCENT = 100;

type DistributionResult = MetricResult & { distribution: Distribution };

interface Query {
  metric: string;
  statistic: string;
  period: string;
}

function binLabel({ lower, upper }: DistributionBin): string {
  return upper === null ? `${lower}h+` : `${lower}-${upper}h`;
}

function shareCell(count: number, n: number): string {
  return n === 0 ? NO_SHARE : `${Math.round((count / n) * PERCENT)}%`;
}

function notes({ lowSample, partial }: Distribution): string {
  return [...(lowSample ? ['(low n)'] : []), ...(partial ? ['partial (migration)'] : [])].map((note) => `${note}\n`).join('');
}

export function hasDistribution(result: MetricResult): result is DistributionResult {
  return result.distribution !== undefined;
}

export function formatDistributionTable({ distribution, workSchedule, migration }: DistributionResult): string {
  const rows = distribution.bins.map((bin) => [binLabel(bin), String(bin.count), shareCell(bin.count, distribution.n)]);
  const schedule = workSchedule ? scheduleLine(workSchedule) : '';
  return `${schedule}${migration ? migrationLines(migration) : ''}${notes(distribution)}${columns([['bin', 'n', 'share'], ...rows])}`;
}

export function formatDistributionJson(query: Query, { distribution, range, unit, workSchedule, migration }: DistributionResult): string {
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
