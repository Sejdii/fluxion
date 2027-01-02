import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { ChartPeriod } from '@fluxion/chart';
import { useState } from 'react';
import { formatValue } from '#src/format.ts';
import type { WorkingDay } from '#src/working-day.ts';

const OTHER = 'Other';

interface PartColumn {
  name: string;
  at: number;
}

interface Segment {
  name: string;
  color: string;
  members: PartColumn[];
}

export interface Breakdown {
  names: string[];
  segments: Segment[];
}

function segmentsOf(names: string[], other: string[]): Segment[] {
  const repositories = names.map((name, at) => ({ name, at }));
  const named = repositories
    .filter(({ name }) => !other.includes(name))
    .map((repository, index) => ({ name: repository.name, color: `var(--repo-${index + 1})`, members: [repository] }));
  const grouped = repositories.filter(({ name }) => other.includes(name));
  if (grouped.length === 0) return named;
  return [...named, { name: OTHER, color: 'var(--repo-other)', members: grouped }];
}

export function breakdownOf({ breakdown }: DashboardMetric): Breakdown | undefined {
  const names = breakdown?.repositories ?? [];
  if (names.length < 2) return undefined;
  return { names, segments: segmentsOf(names, breakdown?.other ?? []) };
}

function valueOf({ members }: Segment, parts: number[]): number | undefined {
  if (members.some(({ at }) => parts[at] === undefined)) return undefined;
  return members.reduce((sum, { at }) => sum + parts[at]!, 0);
}

export function useBreakdownSelection(breakdown: Breakdown | undefined) {
  const [readPeriod, setReadPeriod] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const isolated = breakdown?.segments.some(({ name }) => name === chosen) ? chosen : null;
  const isolate = (name: string) => setChosen(name === isolated ? null : name);
  return { readPeriod, setReadPeriod, isolated, isolate };
}

export type BreakdownSelection = ReturnType<typeof useBreakdownSelection>;

export function stackedPeriodsOf(
  periods: ChartPeriod[],
  metric: DashboardMetric,
  { segments }: Breakdown,
  isolated: string | null,
): ChartPeriod[] {
  return periods.map((period, index) => {
    const parts = metric.rows[index]?.parts;
    if (!parts) return period;
    const stack = segments.map((segment) => ({
      name: segment.name,
      color: segment.color,
      value: valueOf(segment, parts) ?? 0,
      dimmed: isolated !== null && segment.name !== isolated,
    }));
    return { ...period, segments: stack };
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

interface MemberRowProps {
  name: string;
  value: string;
}

function MemberRow({ name, value }: MemberRowProps) {
  return (
    <tr className="member">
      <td>{name}</td>
      <td>{value}</td>
      <td />
    </tr>
  );
}

interface SegmentRowsProps {
  segment: Segment;
  parts: number[];
  isolated: boolean;
  format(value: number | undefined): string;
  share(value: number | undefined): string;
  onIsolate(): void;
}

function SegmentRows({ segment, parts, isolated, format, share, onIsolate }: SegmentRowsProps) {
  const value = valueOf(segment, parts);
  const { name, color, members } = segment;
  return (
    <>
      <RepositoryRow {...{ name, color, isolated, onIsolate }} value={format(value)} share={share(value)} />
      {name === OTHER && isolated
        ? members.map((held) => <MemberRow key={held.name} name={held.name} value={format(parts[held.at])} />)
        : null}
    </>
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
  const formatted = (value: number | undefined) => formatValue(metric.unit, value, day);
  return (
    <table className="breakdown num" aria-label="Repository breakdown">
      <caption>Hover a period to read it here. Click a repository to isolate it.</caption>
      <thead>
        <tr>
          <th>{heading}</th>
          <th>{formatted(total)}</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {breakdown.segments.toReversed().map((segment) => (
          <SegmentRows
            key={segment.name}
            segment={segment}
            parts={parts}
            isolated={segment.name === isolated}
            format={formatted}
            share={(value) => formatValue('share', shareOf(value, parts), day)}
            onIsolate={() => isolate(segment.name)}
          />
        ))}
      </tbody>
    </table>
  );
}
