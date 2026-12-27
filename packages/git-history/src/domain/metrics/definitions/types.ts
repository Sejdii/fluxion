import type { MetricInfo, Presentation, UnplacedPresentation } from '@fluxion/insight';
import type { CommitActivity } from '../../git-history-source.js';
import type { AgentRule } from '../agent-commits.js';
import type { LineTotals } from '../lines-changed.js';
import type { CommitShareView } from '../view-kind.js';

export type CommitOptionName = 'part' | 'onlyAuthor';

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
  selectedBy: { option: CommitOptionName; value: string };
  switchLabel: string;
  presentation: UnplacedPresentation;
  dailyRatePresentation: UnplacedPresentation;
  value: CommitCount;
}

interface CommitMetricBase extends MetricInfo<CommitOptionName> {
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
