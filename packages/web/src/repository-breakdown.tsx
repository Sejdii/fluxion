import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { ChartPeriod } from '@fluxion/chart';
import { useState } from 'react';
import { formatValue } from '#src/format.ts';
import type { WorkingDay } from '#src/working-day.ts';

const MOST_NAMED_REPOSITORIES = 7;

export interface Breakdown {
  repositories: { name: string; color: string }[];
}

export function breakdownOf({ breakdown }: DashboardMetric): Breakdown | undefined {
  const names = breakdown?.repositories ?? [];
  if (names.length < 2 || names.length > MOST_NAMED_REPOSITORIES) return undefined;
  return { repositories: names.map((name, index) => ({ name, color: `var(--repo-${index + 1})` })) };
}

export function useBreakdownSelection(breakdown: Breakdown | undefined) {
  const [readPeriod, setReadPeriod] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const isolated = breakdown?.repositories.some(({ name }) => name === chosen) ? chosen : null;
  const isolate = (name: string) => setChosen(name === isolated ? null : name);
  return { readPeriod, setReadPeriod, isolated, isolate };
}

export type BreakdownSelection = ReturnType<typeof useBreakdownSelection>;

export function stackedPeriodsOf(
  periods: ChartPeriod[],
  metric: DashboardMetric,
  { repositories }: Breakdown,
  isolated: string | null,
): ChartPeriod[] {
  return periods.map((period, index) => {
    const parts = metric.rows[index]?.parts;
    if (!parts) return period;
    const segments = repositories.map((repository, at) => ({
      ...repository,
      value: parts[at] ?? 0,
      dimmed: isolated !== null && repository.name !== isolated,
    }));
    return { ...period, segments };
  });
}

interface SwitchProps {
  byRepository: boolean;
  onChange(byRepository: boolean): void;
}

export function BreakdownSwitch({ byRepository, onChange }: SwitchProps) {
  return (
    <div className="switches">
      <div className="seg" role="group" aria-label="Breakdown">
        <button type="button" aria-pressed={!byRepository} onClick={() => onChange(false)}>
          Pooled
        </button>
        <button type="button" aria-pressed={byRepository} onClick={() => onChange(true)}>
          By repository
        </button>
      </div>
    </div>
  );
}

function shareOf(part: number | undefined, parts: number[]): number | undefined {
  const total = parts.reduce((sum, value) => sum + value, 0);
  if (part === undefined || total === 0) return undefined;
  return Math.round((part / total) * 100);
}

interface RowProps {
  name: string;
  color: string;
  value: string;
  share: string;
  isolated: boolean;
  onIsolate(): void;
}

function RepositoryRow({ name, color, value, share, isolated, onIsolate }: RowProps) {
  return (
    <tr className={isolated ? 'isolated' : undefined} onClick={onIsolate}>
      <td>
        <button type="button" aria-pressed={isolated}>
          <span className="repo-key" style={{ background: color }} />
          {name}
        </button>
      </td>
      <td>{value}</td>
      <td>{share}</td>
    </tr>
  );
}

interface TableProps {
  metric: DashboardMetric;
  breakdown: Breakdown;
  day: WorkingDay;
  selection: BreakdownSelection;
}

function readingOf({ rows, singleValue }: DashboardMetric, readPeriod: string | null) {
  const row = rows.find(({ period }) => period === readPeriod);
  const { values, parts = [] } = row ?? singleValue;
  return { heading: row?.period ?? 'Whole range', total: values['total'], parts };
}

export function BreakdownTable({ metric, breakdown, day, selection }: TableProps) {
  const { readPeriod, isolated, isolate } = selection;
  const { heading, total, parts } = readingOf(metric, readPeriod);
  const fromTop = breakdown.repositories.map((repository, at) => ({ ...repository, part: parts[at] })).reverse();
  return (
    <table className="breakdown num" aria-label="Repository breakdown">
      <caption>Hover a period to read it here. Click a repository to isolate it.</caption>
      <thead>
        <tr>
          <th>{heading}</th>
          <th>{formatValue(metric.unit, total, day)}</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {fromTop.map(({ name, color, part }) => (
          <RepositoryRow
            key={name}
            name={name}
            color={color}
            value={formatValue(metric.unit, part, day)}
            share={formatValue('share', shareOf(part, parts), day)}
            isolated={name === isolated}
            onIsolate={() => isolate(name)}
          />
        ))}
      </tbody>
    </table>
  );
}
