import { isDailyRateUnit, NO_VALUE, partialLabelOf } from '../format.js';
import type { ChartPeriod } from './types.js';

interface TooltipProps {
  period: ChartPeriod;
  format(value: number | null): string;
  showP90: boolean;
  leftPercent: number;
  unit?: string | undefined;
}

function tag(period: ChartPeriod, unit: string | undefined): string {
  const state = period.inProgress ? ' · in progress' : period.lowSample ? ' · low n' : '';
  if (period.noCountedDays && isDailyRateUnit(unit)) return `${state} · no working days`;
  return period.partial ? `${state} · ${partialLabelOf(unit)}` : state;
}

export function Tooltip({ period, format, showP90, leftPercent, unit }: TooltipProps) {
  const hasP90 = showP90 && !period.lowSample;
  return (
    <div role="tooltip" className="chart-tooltip" style={{ left: `${leftPercent}%` }}>
      <div className="label">
        {period.period}
        {tag(period, unit)}
      </div>
      <div>
        {period.valueLabel ?? (showP90 ? 'Median' : 'Total')} {format(period.median)}
      </div>
      {hasP90 ? <div>p90 {format(period.p90)}</div> : null}
      {period.detail ? <div>{period.detail}</div> : <div>n {period.noCountedDays ? NO_VALUE : period.n}</div>}
      {period.commentTotal === undefined ? null : <div>Comments {period.commentTotal}</div>}
    </div>
  );
}
