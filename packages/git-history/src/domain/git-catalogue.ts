import { describedOptions, summariesOf, type DeclaredMetricOption, type MetricSummary } from '@fluxion/insight';
import { gitMetrics, sizeMetrics } from '#src/domain/metrics/definitions/git.ts';
import { statisticsOf } from '#src/domain/metrics/statistics.ts';
import type { GitMetricDefinition } from '#src/domain/metrics/definitions/types.ts';

export function listGitHistoryMetrics(): MetricSummary[] {
  return summariesOf(gitMetrics).map((summary, index) => ({
    ...summary,
    statistics: statisticsOf(gitMetrics[index] as GitMetricDefinition),
  }));
}

export function listGitHistoryMetricOptions(): DeclaredMetricOption[] {
  return describedOptions(gitMetrics);
}

export function isSizeMetric(metric: string): boolean {
  return sizeMetrics.some(({ id }) => id === metric);
}
