import type { CSSProperties } from 'react';
import { xOf, yOf, type Frame } from '#src/geometry.ts';
import type { ChartPeriod } from '#src/types.ts';

interface BarsProps {
  periods: ChartPeriod[];
  frame: Frame;
  max: number;
  pick(period: ChartPeriod): number;
  className: string;
  ratio?: number;
}

const BAR_FILL = 0.6;

export function Bars({ periods, frame, max, pick, className, ratio = BAR_FILL }: BarsProps) {
  const width = ((frame.width - frame.left - frame.right) / periods.length) * ratio;
  const baseline = frame.height - frame.bottom;
  return (
    <>
      {periods.map((period, index) => {
        const top = yOf(frame, max, pick(period));
        if (baseline - top <= 0) return null;
        const style = period.inProgress
          ? { fill: 'none', stroke: 'var(--accent)', strokeDasharray: '4 3' }
          : { fill: 'var(--bar)' };
        return (
          <rect
            key={period.period}
            className={className}
            style={{ '--d': `${(index / periods.length) * 0.6}s` } as CSSProperties}
            x={xOf(frame, periods.length, index) - width / 2}
            y={top}
            width={width}
            height={baseline - top}
            rx={Math.min(6, width / 6)}
            {...style}
          />
        );
      })}
    </>
  );
}
