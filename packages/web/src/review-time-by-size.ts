import type { ReviewTimeBySize, SizeBin } from '@fluxion/pull-requests';
import type { ChartGroup, ChartGroupBar } from '@fluxion/chart';
import { formatValue } from './format.ts';
import type { WorkingDay } from './working-day.ts';

export const SIZE_STATISTICS = ['median', 'p90'] as const;
export const SIZE_SERIES = ['waiting', 'total'] as const;
export const SERIES_NAMES = { waiting: 'Review waiting time', total: 'Total review time' };

export type SizeStatistic = (typeof SIZE_STATISTICS)[number];

export function sizeLabelOf({ lower, upper }: SizeBin): string {
  if (upper === null) return `${lower}+`;
  return lower === 0 ? `<${upper}` : `${lower}–${upper - 1}`;
}

function noteOf({ n, lowSample }: SizeBin): string {
  const count = `${n} ${n === 1 ? 'PR' : 'PRs'}`;
  return lowSample && n > 0 ? `${count} · low n` : count;
}

function barsOf(bin: SizeBin, statistic: SizeStatistic, day: WorkingDay): ChartGroupBar[] {
  const hidden = statistic === 'p90' && bin.lowSample;
  return SIZE_SERIES.map((series) => {
    const value = hidden ? null : bin[series][statistic];
    const text = formatValue('hours', value, day);
    return { series, value, text, title: `${sizeLabelOf(bin)} lines`, detail: `${series} ${statistic} ${text}` };
  });
}

export function sizeGroupsOf({ bins }: ReviewTimeBySize, statistic: SizeStatistic, day: WorkingDay): ChartGroup[] {
  return bins.map((bin) => ({
    label: sizeLabelOf(bin),
    note: noteOf(bin),
    faded: bin.lowSample === true,
    bars: barsOf(bin, statistic, day),
  }));
}
