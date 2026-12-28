import type { ChartPeriod } from '#src/types.ts';

interface TooltipProps {
  period: ChartPeriod;
  format(value: number | null): string;
  showP90: boolean;
  leftPercent: number;
  unit?: string | undefined;
  partialLabel: string;
}

const NO_VALUE = '—';

function tag(period: ChartPeriod, unit: string | undefined, partialLabel: string): string {
  const state = period.inProgress ? ' · in progress' : period.lowSample ? ' · low n' : '';
  if (period.noCountedDays && unit?.endsWith('/day')) return `${state} · no working days`;
  return period.partial ? `${state} · ${period.partialLabel ?? partialLabel}` : state;
}

export function Tooltip({ period, format, showP90, leftPercent, unit, partialLabel }: TooltipProps) {
  const hasP90 = showP90 && !period.lowSample;
  return (
    <div role="tooltip" className="chart-tooltip" style={{ left: `${leftPercent}%` }}>
      <div className="label">
        {period.period}
        {tag(period, unit, partialLabel)}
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
