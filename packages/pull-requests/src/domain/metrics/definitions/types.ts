import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
import type { DistributionMeasure } from '#src/domain/metrics/distribution.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import type { MetricInfo } from '#src/domain/metrics/metric-info.ts';
import type { Judgement } from '@fluxion/insight';
import type { Presentation } from '@fluxion/insight';
import type { Statistic } from '@fluxion/insight';
import type { SharePanelWording } from '@fluxion/insight';
import type { SizeMeasure } from '#src/domain/metrics/review-time-by-size.ts';
import type { AgentShareView } from '#src/domain/metrics/view-kind.ts';

interface PullRequestMetricBase extends MetricInfo {
  perPullRequest: boolean;
  inWorkingTime?: true;
  distribution?: DistributionMeasure;
  weeklyHeatmap?: true;
  calendarHeatmap?: true;
  reviewTimeMap?: true;
  reviewTimeBySize?: SizeMeasure;
  weekdayBreakdown?: DistributionMeasure;
  readsAgents?: true;
  accompanyingPanel?: PanelMetricDefinition;
  view?: AgentShareView;
  tally?(pullRequests: PullRequestActivity[], measurement: Measurement): AgentTally;
  calculate(pullRequests: PullRequestActivity[], statistic: Statistic, measurement: Measurement): number | undefined;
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
