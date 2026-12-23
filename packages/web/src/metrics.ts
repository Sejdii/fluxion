import type { DashboardMetric, DashboardRow, DashboardSummary, Preference } from '@fluxion/core';
import type { ChartPeriod } from './chart/index.js';
import { oneVariantPerChart, type ChosenVariants } from './chart-variants.js';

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

export function isRevertRate(metric: DashboardMetric): boolean {
  return metric.id === 'revertRate';
}

export function isAgentShare(metric: DashboardMetric): boolean {
  return metric.id === 'agentPrs';
}

export function isAgentCommitShare(metric: DashboardMetric): boolean {
  return metric.id === 'agentCommits';
}

export function commitShareCountLabelOf(metric: DashboardMetric): string | undefined {
  if (isRevertRate(metric)) return 'Revert commits';
  return isAgentCommitShare(metric) ? 'Agent commits' : undefined;
}

export function readsAgents(metric: DashboardMetric): boolean {
  return isAgentShare(metric) || isAgentCommitShare(metric);
}

export function agentCountText({ agents }: DashboardSummary): string | undefined {
  return agents ? `${agents.agent} of ${agents.judged} agent PRs` : undefined;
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

export function chartPeriodsOf(metric: DashboardMetric): ChartPeriod[] {
  const key = valueKeyOf(metric);
  const commentTotals = hasTotalAlongside(metric);
  const valueLabel = isAgentCommitShare(metric) ? 'Share' : 'Rate';
  return metric.rows.map((row: DashboardRow) => ({
    ...(row.agents ? { detail: agentCountText(row) as string, valueLabel: 'Share' } : {}),
    period: row.period,
    n: row.n,
    ...(commentTotals && !row.noCountedDays ? { commentTotal: row.values['total'] ?? 0 } : {}),
    ...(row.detail ? { detail: row.detail, valueLabel } : {}),
    ...(row.partial ? { partial: true } : {}),
    ...(row.noCountedDays ? { noCountedDays: true } : {}),
    median: row.values[key] ?? null,
    p90: row.values['p90'] ?? null,
    lowSample: row.lowSample === true,
    inProgress: row.inProgress === true,
  }));
}
