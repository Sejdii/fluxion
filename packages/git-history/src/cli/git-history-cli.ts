import { chosenVariant, formatJson, formatRowsTable, type Asked, type ProductCli } from '@fluxion/insight/cli';
import type { DeclaredMetricOption } from '@fluxion/insight';
import {
  listGitHistoryMetricOptions,
  isSizeMetric,
  listGitHistoryMetrics,
  type GitHistoryMetricUseCases,
  type GitMetricResult,
} from '#src/domain/index.ts';
import { formatLinesTable, hasLines } from '#src/cli/lines-table.ts';
import { formatSizeTable } from '#src/cli/size-table.ts';
import { formatWeekdaysJson, formatWeekdaysTable, hasWeekdayRates } from '#src/cli/weekdays-output.ts';

function outputOf(result: GitMetricResult, { query, json }: Asked, options: DeclaredMetricOption[]): string {
  const variant = chosenVariant(options, query);
  const named = variant && !variant.isDefault ? variant.value : undefined;
  if (hasWeekdayRates(result)) {
    return json ? formatWeekdaysJson(query, result) : formatWeekdaysTable(query, result, named);
  }
  if (json) return formatJson(query, result);
  if (isSizeMetric(query.metric)) return formatSizeTable(query, result);
  if (!variant && !hasLines(result)) return formatRowsTable(query, result);
  return formatLinesTable(query, result, named);
}

function noRateNote({ rows }: GitMetricResult): string | null {
  const missing = rows.filter((row) => row.noCountedDays);
  if (missing.length === 0) return null;
  if (rows.length === 1) return 'no working days in this range, so there is no daily rate';
  return 'periods marked - have no working days, so they have no daily rate';
}

function notesOf(result: GitMetricResult): string[] {
  const rateNote = noRateNote(result);
  const notes = [...(result.shallowNotes ?? []).map((note) => note.text), ...(rateNote ? [rateNote] : [])];
  return notes.map((note) => `note: ${note}`);
}

export function gitHistoryCli(metrics: GitHistoryMetricUseCases): ProductCli {
  const options = listGitHistoryMetricOptions();
  return {
    families: [
      {
        name: 'git',
        metrics: listGitHistoryMetrics(),
        options,
        dateNoun: 'commit',
        flags: [],
        answer: async (request, asked) => {
          const result = await metrics.query(request);
          return { notes: notesOf(result), output: outputOf(result, asked, options) };
        },
      },
    ],
    dashboardFlags: [],
    addCommands: () => {},
    errorText: () => null,
  };
}
