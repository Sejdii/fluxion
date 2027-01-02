import type { MetricInfo, Presentation, UnplacedPresentation } from '@fluxion/insight';
import type { CommitActivity } from '#src/domain/git-history-source.ts';
import type { AgentRule } from '#src/domain/metrics/agent-commits.ts';
import type { LineTotals } from '#src/domain/metrics/lines-changed.ts';
import type { CommitShareView, SizeView } from '#src/domain/metrics/view-kind.ts';

export type CommitOptionName = 'part' | 'onlyAuthor';

export interface CommitMeasurement {
  agents: AgentRule;
}

export type CommitValue = (commits: readonly CommitActivity[], measurement: CommitMeasurement) => number | undefined;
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
  reads?: never;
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
  repositoryBreakdown?: true;
  variants?: readonly CommitVariant[];
}

export interface WholeRangeCommitMetric extends CommitMetricBase {
  value: CommitValue;
  dailyRate?: never;
  variants?: never;
  chart?: never;
  repositoryBreakdown?: never;
  view?: CommitShareView;
}

export type CommitMetricDefinition = SummedCommitMetric | WholeRangeCommitMetric;

export interface SizeMetricDefinition extends MetricInfo<CommitOptionName> {
  reads: 'lineDeltas';
  unit: string;
  presentation: Presentation;
  view: SizeView;
  repositoryBreakdown?: true;
}

export type GitMetricDefinition = CommitMetricDefinition | SizeMetricDefinition;
