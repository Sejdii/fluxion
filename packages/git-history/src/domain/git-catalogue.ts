import { describedOptions, summariesOf, type DeclaredMetricOption, type MetricSummary } from '@fluxion/insight';
import { gitMetrics } from './metrics/definitions/git.js';

export function listGitHistoryMetrics(): MetricSummary[] {
  return summariesOf(gitMetrics);
}

export function listGitHistoryMetricOptions(): DeclaredMetricOption[] {
  return describedOptions(gitMetrics);
}
