import { formatJson, type MetricFamily, type Query } from '@fluxion/insight/cli';
import {
  damagedEntriesWarning,
  listFamilies,
  listMetricOptions,
  listMetricsOf,
  type PullRequestMetricResult,
  type PullRequestMetricUseCases,
} from '../domain/index.js';
import { addExplain } from './explain-command.js';
import { formatDistributionJson, formatDistributionTable, hasDistribution } from './format-distribution.js';
import {
  formatReviewTimeBySizeJson,
  formatReviewTimeBySizeTable,
  hasReviewTimeBySize,
} from './format-review-time-by-size.js';
import { formatTable } from './format-table.js';
import { MIGRATION_FLAG } from './migration-flag.js';

function jsonOf(query: Query, result: PullRequestMetricResult): string {
  if (hasDistribution(result)) return formatDistributionJson(query, result);
  return hasReviewTimeBySize(result) ? formatReviewTimeBySizeJson(query, result) : formatJson(query, result);
}

function tableOf(query: Query, result: PullRequestMetricResult): string {
  if (hasDistribution(result)) return formatDistributionTable(result);
  return hasReviewTimeBySize(result) ? formatReviewTimeBySizeTable(result) : formatTable(query, result);
}

function familyOf(name: string, metrics: PullRequestMetricUseCases): MetricFamily {
  return {
    name,
    metrics: listMetricsOf(name),
    options: listMetricOptions(name),
    dateNoun: 'merge',
    flags: [MIGRATION_FLAG],
    answer: async (request, { query, json }) => {
      const result = await metrics.query(request);
      return {
        notes: (result.damaged ?? []).map((damaged) => `warning: ${damagedEntriesWarning(damaged)}`),
        output: json ? jsonOf(query, result) : tableOf(query, result),
      };
    },
    addSubcommands: (family, io) => addExplain(family, metrics, io),
  };
}

export function pullRequestFamilies(metrics: PullRequestMetricUseCases): MetricFamily[] {
  return listFamilies().map((name) => familyOf(name, metrics));
}
