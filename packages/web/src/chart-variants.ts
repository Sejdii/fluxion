import type { DashboardMetric } from '@fluxion/core';

interface Dimension {
  label: string;
  options: string[];
}

interface VariantChart {
  title: string;
  dimensions: Dimension[];
  ids: string[];
}

export interface Switch {
  label: string;
  options: { label: string; id: string; pressed: boolean }[];
}

export type ChosenVariants = Record<string, string>;

const STATISTIC: Dimension = { label: 'Statistic', options: ['Total', 'Daily rate'] };

const CHARTS: VariantChart[] = [
  {
    title: 'Lines of code',
    dimensions: [{ label: 'Lines', options: ['Changed', 'Added', 'Deleted'] }, STATISTIC],
    ids: ['linesChanged', 'linesChangedPerDay', 'linesAdded', 'linesAddedPerDay', 'linesDeleted', 'linesDeletedPerDay'],
  },
  { title: 'Commits', dimensions: [STATISTIC], ids: ['commits', 'commitsPerDay'] },
];

function chartWith(id: string): VariantChart | undefined {
  return CHARTS.find((chart) => chart.ids.includes(id));
}

export function chartTitleOf(id: string): string | undefined {
  return chartWith(id)?.title;
}

function strideOf(dimensions: Dimension[], position: number): number {
  return dimensions.slice(position + 1).reduce((stride, { options }) => stride * options.length, 1);
}

function chosenOption(chart: VariantChart, id: string, position: number): number {
  const stride = strideOf(chart.dimensions, position);
  return Math.floor(chart.ids.indexOf(id) / stride) % (chart.dimensions[position]?.options.length ?? 1);
}

export function switchesOf(id: string): Switch[] {
  const chart = chartWith(id);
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

export function variantNoteOf(id: string): string | null {
  const chart = chartWith(id);
  if (!chart) return null;
  const changed = chart.dimensions.flatMap(({ options }, position) => {
    const chosen = chosenOption(chart, id, position);
    return chosen === 0 ? [] : [options[chosen]?.toLowerCase()];
  });
  return changed.length > 0 ? changed.join(', ') : null;
}

export function oneVariantPerChart<T extends Pick<DashboardMetric, 'id'>>(metrics: T[], chosen: ChosenVariants): T[] {
  return metrics.filter(({ id }) => {
    const chart = chartWith(id);
    return !chart || id === (chosen[chart.title] ?? chart.ids[0]);
  });
}
