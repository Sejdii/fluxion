import type { DashboardMetric } from '@fluxion/core';
import type { ChartBinMarker, DistributionProps } from '@fluxion/chart';
import { formatValue, PARTIAL_LABEL } from './format.js';
import { nameOf } from './metrics.js';
import type { WorkingDay } from './working-day.js';
import { panelOfKind } from './panel-of-kind.js';

interface Bin {
  lower: number;
  upper: number | null;
}

function edgeOf(hours: number, unit: 'h' | 'd', day: WorkingDay): string {
  return unit === 'd' ? `${+(hours / day.hours).toFixed(1)}` : `${+hours.toFixed(1)}`;
}

function upperUnitOf(upper: number, day: WorkingDay): 'h' | 'd' {
  if (upper > day.hours) return 'd';
  return upper === day.hours && day.scheduled ? 'd' : 'h';
}

function binLabel({ lower, upper }: Bin, day: WorkingDay): string {
  if (upper === null) return `>${edgeOf(lower, 'd', day)}d`;
  const unit = upperUnitOf(upper, day);
  const last = `${edgeOf(upper, unit, day)}${unit}`;
  if (lower === 0) return `<${last}`;
  const lowerUnit = lower >= day.hours ? 'd' : 'h';
  return `${edgeOf(lower, lowerUnit, day)}${lowerUnit === unit ? '' : lowerUnit}–${last}`;
}

const OPEN_BIN_CENTRE = 0.5;

function markerOf(name: string, value: number | null | undefined, bins: Bin[], day: WorkingDay): ChartBinMarker[] {
  if (value === null || value === undefined) return [];
  const index = bins.findIndex(({ lower, upper }) => value >= lower && (upper === null || value < upper));
  const bin = bins[index];
  if (!bin) return [];
  if (bin.upper === null)
    return [{ label: `${name} ${formatValue('hours', value, day)}`, binIndex: index, offsetInBin: OPEN_BIN_CENTRE }];
  return [{ label: name, binIndex: index, offsetInBin: (value - bin.lower) / (bin.upper - bin.lower) }];
}

export function chartDistributionOf(metric: DashboardMetric, day: WorkingDay): DistributionProps | null {
  const distribution = panelOfKind(metric.panels, 'distribution')?.distribution;
  if (!distribution) return null;
  return {
    label: `Distribution of ${nameOf(metric).toLowerCase()}`,
    title: 'Distribution over the range',
    description: `How the ${distribution.n.toLocaleString('en-US')} merged ${distribution.n === 1 ? 'PR' : 'PRs'} of the range spread across ${nameOf(metric).toLowerCase()}`,
    bins: distribution.bins.map((bin) => ({
      label: binLabel(bin, day),
      count: bin.count,
      share: distribution.n === 0 ? 0 : bin.count / distribution.n,
    })),
    markers: [
      ...markerOf('median', metric.singleValue.values['median'], distribution.bins, day),
      ...(distribution.lowSample ? [] : markerOf('p90', metric.singleValue.values['p90'], distribution.bins, day)),
    ],
    notes: [...(distribution.lowSample ? ['low sample'] : []), ...(distribution.partial ? [PARTIAL_LABEL] : [])],
  };
}
