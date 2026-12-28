import { describedOptions, summariesOf, type DeclaredMetricOption, type MetricSummary } from '@fluxion/insight';
import { gitMetrics, sizeMetrics } from '#src/domain/metrics/definitions/git.ts';
import { statisticsOf } from '#src/domain/metrics/statistics.ts';

export function listGitHistoryMetrics(): MetricSummary[] {
  return summariesOf(gitMetrics.map((definition) => ({ ...definition, statistics: statisticsOf(definition) })));
}

export function listGitHistoryMetricOptions(): DeclaredMetricOption[] {
  return describedOptions(gitMetrics);
}

export function isSizeMetric(metric: string): boolean {
  return sizeMetrics.some(({ id }) => id === metric);
}
