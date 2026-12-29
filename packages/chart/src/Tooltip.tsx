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

type Lines = Omit<TooltipProps, 'leftPercent'>;

export function tooltipLines({ period, format, showP90, unit, partialLabel }: Lines): string[] {
  const hasP90 = showP90 && !period.lowSample;
  return [
    `${period.period}${tag(period, unit, partialLabel)}`,
    `${period.valueLabel ?? (showP90 ? 'Median' : 'Total')} ${format(period.median)}`,
    ...(hasP90 ? [`p90 ${format(period.p90)}`] : []),
    period.detail ? period.detail : `n ${period.noCountedDays ? NO_VALUE : period.n}`,
    ...(period.commentTotal === undefined ? [] : [`Comments ${period.commentTotal}`]),
  ];
}

export function Tooltip({ leftPercent, ...props }: TooltipProps) {
  const [label, ...values] = tooltipLines(props);
  return (
    <div role="tooltip" className="chart-tooltip" style={{ left: `${leftPercent}%` }}>
      <div className="label">{label}</div>
      {values.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}
