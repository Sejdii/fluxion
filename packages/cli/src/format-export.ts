import type { ExportOutcome } from '@fluxion/pull-requests';

export function formatExportOutcome(outcome: ExportOutcome): string {
  switch (outcome.status) {
    case 'noFormerRepository':
      return `${outcome.repository}: no former repository is declared\n`;
    case 'saved':
      return `${outcome.repository}: saved ${outcome.former}, ${outcome.pullRequests} merged pull requests through ${outcome.until}, to ${outcome.file}\n`;
    case 'skipped':
      return `${outcome.repository}: skipped ${outcome.former}, already recorded (--force exports it again)\n`;
    case 'notFound':
      return `${outcome.repository}: ${outcome.former} was not found\n`;
    case 'failed':
      return `${outcome.repository}: failed to export ${outcome.former}: ${outcome.reason}\n`;
  }
}

export function formatExportSummary(outcomes: ExportOutcome[]): string {
  const count = (status: ExportOutcome['status']) => outcomes.filter((outcome) => outcome.status === status).length;
  return `Saved ${count('saved')}, skipped ${count('skipped')}, not found ${count('notFound')}, failed ${count('failed')}\n`;
}
