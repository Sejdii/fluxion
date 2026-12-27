import type { PullRequestActivity } from '../../source/pull-request-source.js';
import type { AgentTally } from '../agent-tally.js';
import type { DistributionMeasure } from '../distribution.js';
import type { Measurement } from '../measurement.js';
import type { MetricInfo } from '../metric-info.js';
import type { Judgement } from '@fluxion/insight';
import type { Presentation } from '@fluxion/insight';
import type { Statistic } from '@fluxion/insight';
import type { SharePanelWording } from '@fluxion/insight';
import type { SizeMeasure } from '../review-time-by-size.js';
import type { AgentShareView } from '../view-kind.js';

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
