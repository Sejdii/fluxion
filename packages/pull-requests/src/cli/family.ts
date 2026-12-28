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

interface Format {
  json(query: Query): string;
  table(query: Query): string;
}

type FormatOf = (result: PullRequestMetricResult) => Format | undefined;

function readingFormat<R extends PullRequestMetricResult>(
  has: (result: PullRequestMetricResult) => result is R,
  table: (result: R) => string,
  json: (query: Query, result: R) => string,
): FormatOf {
  return (result) => (has(result) ? { table: () => table(result), json: (query) => json(query, result) } : undefined);
}

const READING_FORMATS: FormatOf[] = [
  readingFormat(hasDistribution, formatDistributionTable, formatDistributionJson),
  readingFormat(hasReviewTimeBySize, formatReviewTimeBySizeTable, formatReviewTimeBySizeJson),
  readingFormat(hasWeekdayBreakdown, formatWeekdayBreakdownTable, formatWeekdayBreakdownJson),
];

function formatOf(result: PullRequestMetricResult): Format {
  const reading = READING_FORMATS.map((formatFor) => formatFor(result)).find((format) => format !== undefined);
  return reading ?? { table: (query) => formatTable(query, result), json: (query) => formatJson(query, result) };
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
        output: json ? formatOf(result).json(query) : formatOf(result).table(query),
      };
    },
    addSubcommands: (family, io) => addExplain(family, metrics, io),
  };
}

export function pullRequestFamilies(metrics: PullRequestMetricUseCases): MetricFamily[] {
  return listFamilies().map((name) => familyOf(name, metrics));
}
