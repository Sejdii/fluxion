import type { MetricResult, MetricRow, MigrationFacts, WorkSchedule } from '@fluxion/core';

const NO_VALUE = '-';

function valueCell(row: MetricRow): string {
  if (row.value === null) return NO_VALUE;
  return row.lowSample ? `${row.value} (low n)` : String(row.value);
}

function periodCell(row: MetricRow): string {
  const inProgress = row.inProgress ? ' (in progress)' : '';
  const partial = row.partial ? ' partial (migration)' : '';
  return `${row.period}${inProgress}${partial}`;
}

function countCell(row: MetricRow): string {
  return row.noCountedDays ? NO_VALUE : String(row.n);
}

export function scheduleLine(schedule: WorkSchedule): string {
  return `working time: ${schedule.days.join(',')} ${schedule.start}-${schedule.end} ${schedule.timeZone}\n`;
}

export function migrationLines({ repositories, treatedAsNew, notFound }: MigrationFacts): string {
  const applied = repositories.length > 0 ? [`migration applied: ${repositories.join(', ')}`] : [];
  const asNew = treatedAsNew.length > 0 ? [`treated as new (not found on any former host): ${treatedAsNew.join(', ')}`] : [];
  const missing = notFound.length > 0 ? [`former repositories not found: ${notFound.join(', ')}`] : [];
  return [...applied, ...asNew, ...missing].map((line) => `${line}\n`).join('');
}

export function columns(cells: string[][]): string {
  const widths = (cells[0] ?? []).map((_, column) => Math.max(...cells.map((row) => (row[column] ?? '').length)));
  return cells.map((row) => row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join('  ').trimEnd()).join('\n') + '\n';
}

export function formatTable(metric: string, { rows, unit, workSchedule, migration }: MetricResult): string {
  const heading = unit ? `${metric} (${unit})` : metric;
  const cells = [['period', heading, 'n'], ...rows.map((r) => [periodCell(r), valueCell(r), countCell(r)])];
  const table = columns(cells);
  const schedule = workSchedule ? scheduleLine(workSchedule) : '';
  return `${schedule}${migration ? migrationLines(migration) : ''}${table}`;
}
