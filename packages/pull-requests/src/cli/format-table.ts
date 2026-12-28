import { formatRowsTable, type Query, type TableAdditions } from '@fluxion/insight/cli';
import type { PullRequestMetricResult, PullRequestMetricRow } from '#src/domain/index.ts';
import { migrationLines } from '#src/cli/format-header.ts';

function agentColumns({ rows }: PullRequestMetricResult): TableAdditions<PullRequestMetricRow> {
  if (!rows.some((row) => row.agents)) return {};
  const unjudged = rows.some((row) => row.agents?.unjudged);
  return {
    heading: ['agent PRs', ...(unjudged ? ['not judged'] : [])],
    cellsOf: ({ agents }) => [String(agents?.agent), ...(unjudged ? [String(agents?.unjudged)] : [])],
  };
}

function periodNote({ partial, migrationGap }: PullRequestMetricRow): string {
  if (!partial) return '';
  return migrationGap ? ' partial (migration)' : ' partial period';
}

export function formatTable(query: Query, result: PullRequestMetricResult): string {
  return formatRowsTable(query, result, {
    header: migrationLines(result.migration),
    periodNote,
    ...agentColumns(result),
  });
}
