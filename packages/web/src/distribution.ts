import type { DashboardMetric } from '@fluxion/core';
import type { ChartBinMarker, DistributionProps } from './chart/index.js';
import { formatValue, PARTIAL_LABEL } from './format.js';
import { nameOf } from './metrics.js';

const HOURS_PER_DAY = 24;

interface Bin {
  lower: number;
  upper: number | null;
}

function binLabel({ lower, upper }: Bin): string {
  if (upper === null) return `>${lower / HOURS_PER_DAY}d`;
  const [unit, scale] = upper > HOURS_PER_DAY ? ['d', HOURS_PER_DAY] : ['h', 1];
  return lower === 0 ? `<${upper / scale}${unit}` : `${lower / scale}–${upper / scale}${unit}`;
}

const OPEN_BIN_CENTRE = 0.5;

function markerOf(name: string, value: number | null | undefined, bins: Bin[]): ChartBinMarker[] {
  if (value === null || value === undefined) return [];
  const index = bins.findIndex(({ lower, upper }) => value >= lower && (upper === null || value < upper));
  const bin = bins[index];
  if (!bin) return [];
  if (bin.upper === null)
    return [{ label: `${name} ${formatValue('hours', value)}`, binIndex: index, offsetInBin: OPEN_BIN_CENTRE }];
  return [{ label: name, binIndex: index, offsetInBin: (value - bin.lower) / (bin.upper - bin.lower) }];
}

export function chartDistributionOf(metric: DashboardMetric): DistributionProps | null {
  const { distribution } = metric;
  if (!distribution) return null;
  return {
    label: `Distribution of ${nameOf(metric).toLowerCase()}`,
    title: 'Distribution over the range',
    description: `How the ${distribution.n.toLocaleString('en-US')} merged ${distribution.n === 1 ? 'PR' : 'PRs'} of the range spread across ${nameOf(metric).toLowerCase()}`,
    bins: distribution.bins.map((bin) => ({
      label: binLabel(bin),
      count: bin.count,
      share: distribution.n === 0 ? 0 : bin.count / distribution.n,
    })),
    markers: [
      ...markerOf('median', metric.singleValue.values['median'], distribution.bins),
      ...(distribution.lowSample ? [] : markerOf('p90', metric.singleValue.values['p90'], distribution.bins)),
    ],
    notes: [...(distribution.lowSample ? ['low sample'] : []), ...(distribution.partial ? [PARTIAL_LABEL] : [])],
  };
}
