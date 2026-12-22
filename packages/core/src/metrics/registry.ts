import type { PullRequestActivity } from '../source/pull-request-source.js';
import { commentCount, prSize, reviewerCount } from './discussion.js';
import { reviewWaitingHours, totalReviewHours } from './review-time.js';
import type { WorkSchedule } from './work-schedule.js';
import type { DistributionMeasure } from './distribution.js';
import { summarize, type Statistic } from './statistics.js';
import { linesChanged } from './lines-changed.js';
import { commits } from './commits.js';
import { revertRate } from './revert-rate.js';
import { commentedShare } from './commented-prs.js';
import type { MetricInfo } from './metric-info.js';
import { agentShare, agentTally, type AgentRule, type AgentTally } from './agent-prs.js';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}

export interface MetricDefinition extends MetricInfo {
  perPullRequest: boolean;
  distribution?: DistributionMeasure;
  weeklyHeatmap?: true;
  calendarHeatmap?: true;
  reviewTimeMap?: true;
  commentedPrsPanel?: true;
  panelOnly?: true;
  tally?(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally;
  calculate(pullRequests: PullRequestActivity[], statistic: Statistic, measurement: Measurement): number | null;
}

export const DISTRIBUTION = 'distribution';

export interface MetricSummary {
  family: string;
  id: string;
  description: string;
  statistics: readonly string[];
}

function tallyOf(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally {
  return agentTally(pullRequests, measurement.agents);
}

const registry: readonly MetricDefinition[] = [
  {
    id: 'prsMerged',
    family: 'pr',
    description: 'Pull requests merged per period',
    statistics: ['total'],
    perPullRequest: false,
    weeklyHeatmap: true,
    calendarHeatmap: true,
    calculate: (pullRequests) => pullRequests.length,
  },
  {
    id: 'reviewWaitingTime',
    family: 'pr',
    description: 'Hours from ready for review to first response',
    statistics: ['median', 'p90'],
    unit: 'hours',
    perPullRequest: true,
    distribution: reviewWaitingHours,
    calculate: (pullRequests, statistic, measurement) =>
      summarize(
        pullRequests.map((pullRequest) => reviewWaitingHours(pullRequest, measurement.schedule)),
        statistic,
      ),
  },
  {
    id: 'totalReviewTime',
    family: 'pr',
    description: 'Hours from ready for review to merge',
    statistics: ['median', 'p90'],
    unit: 'hours',
    perPullRequest: true,
    reviewTimeMap: true,
    calculate: (pullRequests, statistic, measurement) =>
      summarize(
        pullRequests.map((pullRequest) => totalReviewHours(pullRequest, measurement.schedule)),
        statistic,
      ),
  },
  {
    id: 'prSize',
    family: 'pr',
    description: 'Lines added plus lines deleted',
    statistics: ['median', 'p90'],
    unit: 'lines',
    perPullRequest: true,
    calculate: (pullRequests, statistic) => summarize(pullRequests.map(prSize), statistic),
  },
  {
    id: 'comments',
    family: 'pr',
    description: 'Human comments per pull request; total is the sum over the period',
    statistics: ['median', 'p90', 'total'],
    perPullRequest: true,
    commentedPrsPanel: true,
    calculate: (pullRequests, statistic) => {
      const counts = pullRequests.map(commentCount);
      return statistic === 'total' ? counts.reduce((sum, count) => sum + count, 0) : summarize(counts, statistic);
    },
  },
  {
    id: 'reviewers',
    family: 'pr',
    description: 'Distinct human reviewers per pull request',
    statistics: ['median', 'p90'],
    perPullRequest: true,
    calculate: (pullRequests, statistic) => summarize(pullRequests.map(reviewerCount), statistic),
  },
  {
    id: 'commentedPrs',
    family: 'pr',
    description: 'Share of merged pull requests with at least one human comment or review, in percent',
    statistics: ['share'],
    unit: 'share',
    perPullRequest: true,
    panelOnly: true,
    calculate: (pullRequests) => commentedShare(pullRequests),
  },
  {
    id: 'agentPrs',
    family: 'pr',
    description: 'Share of merged pull requests an agent opened or has a commit in, in percent',
    statistics: ['share'],
    unit: 'share',
    perPullRequest: true,
    tally: tallyOf,
    calculate: (pullRequests, _statistic, measurement) => agentShare(tallyOf(pullRequests, measurement)),
  },
];

export function statisticsOf({ statistics, distribution }: MetricInfo & { distribution?: unknown }): readonly string[] {
  return distribution ? [...statistics, DISTRIBUTION] : statistics;
}

const allMetrics: readonly MetricInfo[] = [...registry, linesChanged, commits, revertRate];

export function listMetrics(): MetricSummary[] {
  return allMetrics.map((definition) => ({
    family: definition.family,
    id: definition.id,
    description: definition.description,
    statistics: statisticsOf(definition),
  }));
}

export function listMetricsOf(family: string): MetricSummary[] {
  return listMetrics().filter((metric) => metric.family === family);
}

export function definitionsOf(family: string): MetricDefinition[] {
  return registry.filter((metric) => metric.family === family);
}

export function listFamilies(): string[] {
  return [...new Set(allMetrics.map((metric) => metric.family))];
}

export function findMetric(family: string, id: string): MetricDefinition | undefined {
  return registry.find((metric) => metric.family === family && metric.id === id);
}

export interface MetricValue {
  metric: string;
  unit?: string;
  value: number | null;
}

export function valuesOfPullRequest(
  family: string,
  pullRequest: PullRequestActivity,
  measurement: Measurement,
): MetricValue[] {
  return registry
    .filter((definition) => definition.family === family)
    .map((definition) => {
      const value = definition.calculate([pullRequest], definition.statistics[0], measurement);
      return definition.unit
        ? { metric: definition.id, unit: definition.unit, value }
        : { metric: definition.id, value };
    });
}

export function infosOf(family: string): MetricInfo[] {
  return allMetrics.filter((metric) => metric.family === family);
}
