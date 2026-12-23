import type { DashboardMetric, DashboardRow, DashboardSummary } from '@fluxion/core';
import type { ChartPeriod } from './chart/index.js';
import { chartTitleOf, oneVariantPerChart, type ChosenVariants } from './chart-variants.js';

const PULL_REQUEST_METRIC_NAMES = {
  reviewWaitingTime: 'Review waiting time',
  totalReviewTime: 'Total review time',
  prsMerged: 'PRs merged',
  prSize: 'PR size',
  comments: 'Comments',
  reviewers: 'Reviewers',
  agentPrs: 'Agent PR share',
};

const GIT_METRIC_NAMES = {
  linesChanged: 'Lines changed',
  linesAdded: 'Lines added',
  linesDeleted: 'Lines deleted',
  commits: 'Commits',
  linesChangedPerDay: 'Daily rate of lines changed',
  linesAddedPerDay: 'Daily rate of lines added',
  linesDeletedPerDay: 'Daily rate of lines deleted',
  commitsPerDay: 'Daily rate of commits',
  revertRate: 'Revert rate',
  agentCommits: 'Agent commit share',
};

export const METRIC_NAMES: Record<string, string> = { ...PULL_REQUEST_METRIC_NAMES, ...GIT_METRIC_NAMES };

function railCountOf(names: Record<string, string>): number {
  return oneVariantPerChart(
    Object.keys(names).map((id) => ({ id })),
    {},
  ).length;
}

export const PULL_REQUEST_RAIL_COUNT = railCountOf(PULL_REQUEST_METRIC_NAMES);
export const GIT_RAIL_COUNT = railCountOf(GIT_METRIC_NAMES);

export type Preference = 'lower' | 'higher' | 'neutral';

const PREFERENCES: Record<string, Preference> = {
  reviewWaitingTime: 'lower',
  totalReviewTime: 'lower',
  prsMerged: 'higher',
  commits: 'higher',
  commitsPerDay: 'higher',
  revertRate: 'lower',
};

const HELP: Record<string, string> = {
  reviewWaitingTime: 'median, ready for review → first response',
  totalReviewTime: 'median, ready for review → merge',
  prsMerged: 'merged in the range',
  prSize: 'median lines changed',
  comments: 'median per merged PR',
  reviewers: 'median per merged PR',
  linesChanged: 'added plus deleted, on the default branch',
  linesAdded: 'added, on the default branch',
  linesDeleted: 'deleted, on the default branch',
  commits: 'on the default branch, merge commits left out',
  linesChangedPerDay: 'per day, added plus deleted; working days when a schedule is set',
  linesAddedPerDay: 'per day, added; working days when a schedule is set',
  linesDeletedPerDay: 'per day, deleted; working days when a schedule is set',
  commitsPerDay: 'per day, merge commits left out; working days when a schedule is set',
  revertRate: 'share of commits that are reverts, merge commits left out',
  agentPrs: 'share of merged PRs an agent opened or has a commit in, as author or co-author',
  agentCommits: 'share of commits an agent authored or co-authored, merge commits left out',
};

const MORE_FEWER: [string, string] = ['more', 'fewer'];

const WORDS: Record<string, [string, string]> = {
  reviewWaitingTime: ['slower', 'faster'],
  totalReviewTime: ['slower', 'faster'],
  prSize: ['larger', 'smaller'],
  revertRate: ['higher', 'lower'],
  agentPrs: ['higher', 'lower'],
  agentCommits: ['higher', 'lower'],
};

const ONLY_AUTHOR_HELP: Record<string, string> = {
  agentPrs: 'share of merged PRs that an agent account opened',
  agentCommits: 'share of commits with an agent as author, merge commits left out',
};

export function helpOf(metric: DashboardMetric): string {
  const onlyAuthor = metric.onlyAuthor ? ONLY_AUTHOR_HELP[metric.id] : undefined;
  return onlyAuthor ?? HELP[metric.id] ?? '';
}

export function wordsOf(metric: DashboardMetric): [string, string] {
  return WORDS[metric.id] ?? MORE_FEWER;
}

export function preferenceOf(metric: DashboardMetric): Preference {
  return PREFERENCES[metric.id] ?? 'neutral';
}

export function nameOf(metric: DashboardMetric): string {
  return METRIC_NAMES[metric.id] ?? metric.id;
}

export function titleOf(metric: DashboardMetric): string {
  return chartTitleOf(metric.id) ?? nameOf(metric);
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
  const position = (metric: DashboardMetric): number => Object.keys(METRIC_NAMES).indexOf(metric.id);
  return [...metrics].sort((a, b) => position(a) - position(b));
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
