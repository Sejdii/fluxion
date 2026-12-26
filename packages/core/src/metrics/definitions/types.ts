import type { CommitActivity } from '../../source/git-history-source.js';
import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { AgentRule } from '../agent-prs.js';
import type { AgentTally } from '../../insight/agent-tally.js';
import type { DistributionMeasure } from '../distribution.js';
import type { LineTotals } from '../lines-changed.js';
import type { OptionSelection } from '../metric-option.js';
import type { Measurement } from '../measurement.js';
import type { MetricInfo } from '../metric-info.js';
import type { Judgement, Presentation, UnplacedPresentation } from '../../insight/presentation.js';
import type { Statistic } from '../../insight/statistics.js';
import type { SharePanelWording } from '../../insight/share-panel.js';
import type { SizeMeasure } from '../review-time-by-size.js';
import type { AgentShareView, CommitShareView } from '../view-kind.js';

interface PullRequestMetricBase extends MetricInfo {
  perPullRequest: boolean;
  inWorkingTime?: true;
  distribution?: DistributionMeasure;
  weeklyHeatmap?: true;
  calendarHeatmap?: true;
  reviewTimeMap?: true;
  reviewTimeBySize?: SizeMeasure;
  readsAgents?: true;
  accompanyingPanel?: PanelMetricDefinition;
  view?: AgentShareView;
  tally?(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally;
  calculate(pullRequests: PullRequestActivity[], statistic: Statistic, measurement: Measurement): number | null;
}

export type ShownPullRequestMetric = PullRequestMetricBase & { panelOnly?: never; presentation: Presentation };

export interface SharePanelDeclaration {
  judgement: Judgement;
  wording(measurement: Measurement): SharePanelWording;
  partCount(pullRequests: PullRequestActivity[], measurement: Measurement): number;
}

export type PanelMetricDefinition = PullRequestMetricBase & {
  panelOnly: true;
  sharePanel: SharePanelDeclaration;
  leftOutOfExplain?: true;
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
  selectedBy: OptionSelection;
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
