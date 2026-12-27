import type { ChartDimension, GroupMetric as DashboardMetric } from '@fluxion/insight';

export interface Switch {
  label: string;
  options: { label: string; id: string; pressed: boolean }[];
}

export type ChosenVariants = Record<string, string>;

type Charted = Pick<DashboardMetric, 'id' | 'chart'>;
type Chart = NonNullable<DashboardMetric['chart']>;

function strideOf(dimensions: ChartDimension[], position: number): number {
  return dimensions.slice(position + 1).reduce((stride, { options }) => stride * options.length, 1);
}

function chosenOption(chart: Chart, id: string, position: number): number {
  const stride = strideOf(chart.dimensions, position);
  return Math.floor(chart.ids.indexOf(id) / stride) % (chart.dimensions[position]?.options.length ?? 1);
}

export function switchesOf({ id, chart }: Charted): Switch[] {
  if (!chart) return [];
  return chart.dimensions.map(({ label, options }, position) => {
    const chosen = chosenOption(chart, id, position);
    const stride = strideOf(chart.dimensions, position);
    return {
      label,
      options: options.map((option, index) => ({
        label: option,
        id: chart.ids[chart.ids.indexOf(id) + (index - chosen) * stride] as string,
        pressed: index === chosen,
      })),
    };
  });
}

export function variantNoteOf({ id, chart }: Charted): string | null {
  if (!chart) return null;
  const changed = chart.dimensions.flatMap(({ options }, position) => {
    const chosen = chosenOption(chart, id, position);
    return chosen === 0 ? [] : [options[chosen]?.toLowerCase()];
  });
  return changed.length > 0 ? changed.join(', ') : null;
}

export function oneVariantPerChart<T extends Charted>(metrics: T[], chosen: ChosenVariants): T[] {
  return metrics.filter(({ id, chart }) => !chart || id === (chosen[chart.title] ?? chart.ids[0]));
}
