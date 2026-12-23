import type { PullRequestActivity } from '../source/pull-request-source.js';
import { gitMetrics } from './definitions/git.js';
import { pullRequestMetrics } from './definitions/pull-request.js';
import type { Measurement, MetricDefinition } from './definitions/types.js';
import type { MetricInfo } from './metric-info.js';

export type { Measurement, MetricDefinition };

export const DISTRIBUTION = 'distribution';

export interface MetricSummary {
  family: string;
  id: string;
  description: string;
  statistics: readonly string[];
}

export function statisticsOf({ statistics, distribution }: MetricInfo & { distribution?: unknown }): readonly string[] {
  return distribution ? [...statistics, DISTRIBUTION] : statistics;
}

const allMetrics: readonly MetricInfo[] = [...pullRequestMetrics, ...gitMetrics];

export function listMetrics(): MetricSummary[] {
  return allMetrics.map((definition) => ({
    family: definition.family,
    id: definition.id,
    description: definition.description,
    statistics: statisticsOf(definition),
  }));
}

export function listMetricsOf(family: string): MetricSummary[] {
  return listMetrics().filter((metric) => metric.family === family);
}

export function definitionsOf(family: string): MetricDefinition[] {
  return pullRequestMetrics.filter((metric) => metric.family === family);
}

export function listFamilies(): string[] {
  return [...new Set(allMetrics.map((metric) => metric.family))];
}

export function findMetric(family: string, id: string): MetricDefinition | undefined {
  return pullRequestMetrics.find((metric) => metric.family === family && metric.id === id);
}

export function isInWorkingTime(id: string): boolean {
  return pullRequestMetrics.some((definition) => definition.id === id && definition.inWorkingTime);
}

export interface MetricValue {
  metric: string;
  unit?: string;
  value: number | null;
}

export function valuesOfPullRequest(
  family: string,
  pullRequest: PullRequestActivity,
  measurement: Measurement,
): MetricValue[] {
  return pullRequestMetrics
    .filter((definition) => definition.family === family)
    .map((definition) => {
      const value = definition.calculate([pullRequest], definition.statistics[0], measurement);
      return definition.unit
        ? { metric: definition.id, unit: definition.unit, value }
        : { metric: definition.id, value };
    });
}

export function infosOf(family: string): MetricInfo[] {
  return allMetrics.filter((metric) => metric.family === family);
}
