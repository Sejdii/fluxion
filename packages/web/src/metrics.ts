import type { AgentTally } from '@fluxion/pull-requests';
import type {
  GroupMetric as DashboardMetric,
  GroupRow as DashboardRow,
  GroupSummary as DashboardSummary,
  Preference,
} from '@fluxion/insight';
import type { ChartPeriod } from '@fluxion/chart';
import { oneVariantPerChart, type ChosenVariants } from './chart-variants.ts';
import { drawnViewOf } from './drawn-view.ts';
import { panelOfKind } from './panel-of-kind.ts';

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

export function agentTallyOf(metric: DashboardMetric) {
  return panelOfKind(metric.panels, 'agent-tally');
}

export function agentCountText(tally: AgentTally | undefined): string | undefined {
  return tally ? `${tally.agent} of ${tally.judged} agent PRs` : undefined;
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
  const view = drawnViewOf(metric);
  const valueLabel = view?.kind === 'commitShare' ? view.valueLabel : 'Rate';
  const tallies = agentTallyOf(metric)?.periods;
  const agentDetailOf = ({ period }: DashboardRow) => agentCountText(tallies?.[period]);
  return metric.rows.map((row: DashboardRow) => ({
    ...(tallies ? { detail: agentDetailOf(row) as string, valueLabel: 'Share' } : {}),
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
