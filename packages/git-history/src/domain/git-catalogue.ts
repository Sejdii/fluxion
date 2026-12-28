import { describedOptions, summariesOf, type DeclaredMetricOption, type MetricSummary } from '@fluxion/insight';
import { gitMetrics } from '#src/domain/metrics/definitions/git.ts';

export function listGitHistoryMetrics(): MetricSummary[] {
  return summariesOf(gitMetrics);
}

export function listGitHistoryMetricOptions(): DeclaredMetricOption[] {
  return describedOptions(gitMetrics);
}
