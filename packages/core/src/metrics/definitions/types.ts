import type { CommitActivity } from '../../source/git-history-source.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { AgentRule, AgentTally } from '../agent-prs.js';
import type { DistributionMeasure } from '../distribution.js';
import type { LineTotals } from '../lines-changed.js';
import type { MetricInfo } from '../metric-info.js';
import type { Presentation, UnplacedPresentation } from '../presentation.js';
import type { Statistic } from '../statistics.js';
import type { AgentShareView, CommitShareView, SharePanelKind } from '../view-kind.js';
import type { WorkSchedule } from '../../calendar/work-schedule.js';

export interface Measurement {
  schedule?: WorkSchedule | undefined;
  agents: AgentRule;
}

interface PullRequestMetricBase extends MetricInfo {
  perPullRequest: boolean;
  inWorkingTime?: true;
  distribution?: DistributionMeasure;
  weeklyHeatmap?: true;
  calendarHeatmap?: true;
  reviewTimeMap?: true;
  accompanyingPanel?: PanelMetricDefinition;
  view?: AgentShareView;
  tally?(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally;
  calculate(pullRequests: PullRequestActivity[], statistic: Statistic, measurement: Measurement): number | null;
}

export type ShownPullRequestMetric = PullRequestMetricBase & { panelOnly?: never; presentation: Presentation };

export type PanelMetricDefinition = PullRequestMetricBase & {
  panelOnly: true;
  panelKind: SharePanelKind;
  presentation?: never;
};

export type PullRequestMetricDefinition = ShownPullRequestMetric | PanelMetricDefinition;

export interface CommitMeasurement {
  agents: AgentRule;
}

export type CommitValue = (commits: readonly CommitActivity[], measurement: CommitMeasurement) => number | null;
export type CommitCount = (commits: readonly CommitActivity[]) => number;

export interface DailyRateVariant {
  id: string;
  unit: string;
  presentation: UnplacedPresentation;
}

export interface CommitVariant {
  id: string;
  dailyRateId: string;
  selectedBy: { option: string; value: string };
  switchLabel: string;
  presentation: UnplacedPresentation;
  dailyRatePresentation: UnplacedPresentation;
  value: CommitCount;
}

interface CommitMetricBase extends MetricInfo {
  unit: string;
  presentation: Presentation;
  queryOmitsUnit?: true;
  readsAgents?: true;
  detail?(commits: readonly CommitActivity[], measurement: CommitMeasurement): string | undefined;
  columns?(commits: readonly CommitActivity[]): LineTotals;
}

export interface SummedCommitMetric extends CommitMetricBase {
  value: CommitCount;
  dailyRate: DailyRateVariant;
  view?: never;
  chart: { title: string; variantSwitch?: { label: string; ownLabel: string } };
  variants?: readonly CommitVariant[];
}

export interface WholeRangeCommitMetric extends CommitMetricBase {
  value: CommitValue;
  dailyRate?: never;
  variants?: never;
  chart?: never;
  view?: CommitShareView;
}

export type CommitMetricDefinition = SummedCommitMetric | WholeRangeCommitMetric;
