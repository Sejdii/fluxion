import type { CommitActivity } from '../../source/git-history-source.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { AgentRule, AgentTally } from '../agent-prs.js';
import type { DistributionMeasure } from '../distribution.js';
import type { LinePart, LineTotals } from '../lines-changed.js';
import type { MetricInfo } from '../metric-info.js';
import type { Statistic } from '../statistics.js';
import type { WorkSchedule } from '../work-schedule.js';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}

export interface MetricDefinition extends MetricInfo {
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

export type CommitTotal = (commits: readonly CommitActivity[]) => number;

export interface CommitVariant {
  id: string;
  part: LinePart;
  total: CommitTotal;
}

export interface SummedCommitMetric extends MetricInfo {
  kind: 'sum';
  unit: string;
  queryOmitsUnit?: true;
  dailyRateUnit: string;
  total: CommitTotal;
  columns?(commits: readonly CommitActivity[]): LineTotals;
  variants?: readonly CommitVariant[];
}

export interface ShareCommitMetric extends MetricInfo {
  kind: 'share';
  unit: string;
  share(commits: readonly CommitActivity[]): number | null;
  detail(commits: readonly CommitActivity[]): string | undefined;
}

export type CommitMetricDefinition = SummedCommitMetric | ShareCommitMetric;
