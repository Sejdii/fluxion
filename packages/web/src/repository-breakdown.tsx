import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { ChartPeriod } from '@fluxion/chart';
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

export function stackedPeriodsOf(
  periods: ChartPeriod[],
  metric: DashboardMetric,
  { repositories }: Breakdown,
): ChartPeriod[] {
  return periods.map((period, index) => {
    const parts = metric.rows[index]?.parts;
    if (!parts) return period;
    return { ...period, segments: repositories.map((repository, at) => ({ ...repository, value: parts[at] ?? 0 })) };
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

interface TableProps {
  metric: DashboardMetric;
  breakdown: Breakdown;
  day: WorkingDay;
}

export function BreakdownTable({ metric, breakdown, day }: TableProps) {
  const { values, parts = [] } = metric.singleValue;
  const fromTop = breakdown.repositories.map((repository, at) => ({ ...repository, part: parts[at] })).reverse();
  return (
    <table className="breakdown num" aria-label="Repository breakdown">
      <thead>
        <tr>
          <th>Whole range</th>
          <th>{formatValue(metric.unit, values['total'], day)}</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {fromTop.map(({ name, color, part }) => (
          <tr key={name}>
            <td>
              <span className="repo-key" style={{ background: color }} />
              {name}
            </td>
            <td>{formatValue(metric.unit, part, day)}</td>
            <td>{formatValue('share', shareOf(part, parts), day)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
