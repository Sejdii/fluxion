import { describedOptions, summariesOf, type DeclaredMetricOption, type MetricSummary } from '@fluxion/insight';
import { gitMetrics, sizeMetrics } from '#src/domain/metrics/definitions/git.ts';

export function listGitHistoryMetrics(): MetricSummary[] {
  return summariesOf(gitMetrics);
}

export function listGitHistoryMetricOptions(): DeclaredMetricOption[] {
  return describedOptions(gitMetrics);
}

export function isSizeMetric(metric: string): boolean {
  return sizeMetrics.some(({ id }) => id === metric);
}
