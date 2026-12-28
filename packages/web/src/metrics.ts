import type {
  GroupMetric as DashboardMetric,
  GroupRow as DashboardRow,
  GroupSummary as DashboardSummary,
  Preference,
} from '@fluxion/insight';
import type { PeriodFacts, ViewDrawer } from '@fluxion/insight/web';
import type { ChartPeriod } from '@fluxion/chart';
import { oneVariantPerChart, type ChosenVariants } from './chart-variants.ts';

export function helpOf(metric: DashboardMetric): string {
  return metric.presentation.help;
}

type Judged = { presentation: Pick<DashboardMetric['presentation'], 'preference' | 'words'> };

export function wordsOf(metric: Judged): [string, string] {
  return metric.presentation.words;
}

export function preferenceOf(metric: Judged): Preference {
  return metric.presentation.preference;
}

export function nameOf(metric: DashboardMetric): string {
  return metric.presentation.name;
}

export function titleOf(metric: DashboardMetric): string {
  return metric.chart?.title ?? nameOf(metric);
}

export function isTotal(metric: DashboardMetric): boolean {
  return metric.singleValue.values['median'] === undefined && metric.singleValue.values['total'] !== undefined;
}

function valueKeyOf(metric: DashboardMetric): 'total' | 'share' | 'median' {
  if (metric.unit === 'share') return 'share';
  return isTotal(metric) ? 'total' : 'median';
}

export function hasTotalAlongside(metric: DashboardMetric): boolean {
  return metric.singleValue.values['median'] !== undefined && metric.singleValue.values['total'] !== undefined;
}

export function headlineOf(metric: DashboardMetric, singleValue: DashboardSummary): number | null {
  return singleValue.values[valueKeyOf(metric)] ?? null;
}

export function inRailOrder(metrics: DashboardMetric[]): DashboardMetric[] {
  return [...metrics].sort((a, b) => a.presentation.position - b.presentation.position);
}

export function railMetricsOf(metrics: DashboardMetric[], chosen: ChosenVariants): DashboardMetric[] {
  return oneVariantPerChart(inRailOrder(metrics), chosen);
}

function factsOf(metric: DashboardMetric, row: DashboardRow, view: ViewDrawer | undefined): PeriodFacts {
  if (view) return view.periodFacts(metric, row);
  return row.detail ? { detail: row.detail, valueLabel: 'Rate' } : {};
}

export function chartPeriodsOf(metric: DashboardMetric, view?: ViewDrawer): ChartPeriod[] {
  const key = valueKeyOf(metric);
  const commentTotals = hasTotalAlongside(metric);
  return metric.rows.map((row: DashboardRow) => ({
    ...factsOf(metric, row, view),
    period: row.period,
    n: row.n,
    ...(commentTotals && !row.noCountedDays ? { commentTotal: row.values['total'] ?? 0 } : {}),
    ...(row.partial ? { partial: true } : {}),
    ...(row.noCountedDays ? { noCountedDays: true } : {}),
    ...(metric.standsWithoutItems ? { standsWithoutItems: true } : {}),
    median: row.values[key] ?? null,
    p90: row.values['p90'] ?? null,
    lowSample: row.lowSample === true,
    inProgress: row.inProgress === true,
  }));
}
