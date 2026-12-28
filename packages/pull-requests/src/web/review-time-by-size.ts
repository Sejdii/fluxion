import type { ReviewTimeBySize, SizeBin } from '#src/domain/index.ts';
import type { ChartGroup, ChartGroupBar } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';

export const SIZE_STATISTICS = ['median', 'p90'] as const;
export const SIZE_SERIES = ['waiting', 'total'] as const;
export const SERIES_NAMES = { waiting: 'Review waiting time', total: 'Total review time' };

export type SizeStatistic = (typeof SIZE_STATISTICS)[number];

export function sizeLabelOf({ lower, upper }: SizeBin): string {
  if (upper === undefined) return `${lower}+`;
  return lower === 0 ? `<${upper}` : `${lower}–${upper - 1}`;
}

function noteOf({ n, lowSample }: SizeBin): string {
  const count = `${n} ${n === 1 ? 'PR' : 'PRs'}`;
  return lowSample && n > 0 ? `${count} · low n` : count;
}

function barsOf(bin: SizeBin, statistic: SizeStatistic, day: WorkingDay): ChartGroupBar[] {
  const hidden = statistic === 'p90' && bin.lowSample;
  return SIZE_SERIES.map((series) => {
    const value = hidden ? null : (bin[series][statistic] ?? null);
    const text = day.format('hours', value);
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
