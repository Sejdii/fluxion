import type { CommitActivity } from '../../source/git-history-source.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { AgentRule, AgentTally } from '../agent-prs.js';
import type { DistributionMeasure } from '../distribution.js';
import type { LineTotals } from '../lines-changed.js';
import type { MetricInfo } from '../metric-info.js';
import type { Statistic } from '../statistics.js';
import type { WorkSchedule } from '../work-schedule.js';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}

export interface PullRequestMetricDefinition extends MetricInfo {
  perPullRequest: boolean;
  inWorkingTime?: true;
  distribution?: DistributionMeasure;
  weeklyHeatmap?: true;
  calendarHeatmap?: true;
  reviewTimeMap?: true;
  commentedPrsPanel?: true;
  panelOnly?: true;
  tally?(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally;
  calculate(pullRequests: PullRequestActivity[], statistic: Statistic, measurement: Measurement): number | null;
}

export interface CommitMeasurement {
  agents: AgentRule;
}

export type CommitValue = (commits: readonly CommitActivity[], measurement: CommitMeasurement) => number | null;
export type CommitCount = (commits: readonly CommitActivity[]) => number;

export interface DailyRateVariant {
  id: string;
  unit: string;
}

export interface CommitVariant {
  id: string;
  dailyRateId: string;
  selectedBy: { option: string; value: string };
  value: CommitCount;
}

interface CommitMetricBase extends MetricInfo {
  unit: string;
  queryOmitsUnit?: true;
  readsAgents?: true;
  detail?(commits: readonly CommitActivity[], measurement: CommitMeasurement): string | undefined;
  columns?(commits: readonly CommitActivity[]): LineTotals;
}

export interface SummedCommitMetric extends CommitMetricBase {
  value: CommitCount;
  dailyRate: DailyRateVariant;
  variants?: readonly CommitVariant[];
}

export interface WholeRangeCommitMetric extends CommitMetricBase {
  value: CommitValue;
  dailyRate?: never;
  variants?: never;
}

export type CommitMetricDefinition = SummedCommitMetric | WholeRangeCommitMetric;
