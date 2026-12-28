import { formatJson, type MetricFamily, type Query } from '@fluxion/insight/cli';
import {
  damagedEntriesWarning,
  listFamilies,
  listMetricOptions,
  listMetricsOf,
  type PullRequestMetricResult,
  type PullRequestMetricUseCases,
} from '#src/domain/index.ts';
import { addExplain } from '#src/cli/explain-command.ts';
import { formatDistributionJson, formatDistributionTable, hasDistribution } from '#src/cli/format-distribution.ts';
import {
  formatReviewTimeBySizeJson,
  formatReviewTimeBySizeTable,
  hasReviewTimeBySize,
} from '#src/cli/format-review-time-by-size.ts';
import {
  formatWeekdayBreakdownJson,
  formatWeekdayBreakdownTable,
  hasWeekdayBreakdown,
} from '#src/cli/format-weekday-breakdown.ts';
import { formatTable } from '#src/cli/format-table.ts';
import { MIGRATION_FLAG } from '#src/cli/migration-flag.ts';

function jsonOf(query: Query, result: PullRequestMetricResult): string {
  if (hasDistribution(result)) return formatDistributionJson(query, result);
  if (hasWeekdayBreakdown(result)) return formatWeekdayBreakdownJson(query, result);
  return hasReviewTimeBySize(result) ? formatReviewTimeBySizeJson(query, result) : formatJson(query, result);
}

function tableOf(query: Query, result: PullRequestMetricResult): string {
  if (hasDistribution(result)) return formatDistributionTable(result);
  if (hasWeekdayBreakdown(result)) return formatWeekdayBreakdownTable(result);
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
