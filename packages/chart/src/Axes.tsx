import { xOf, yOf, type Frame } from '#src/geometry.ts';
import { labelledIndexes, periodLabel } from '#src/labels.ts';
import { tickLabel, type Scale } from '#src/scale.ts';
import type { ChartPeriod } from '#src/types.ts';

const TICK_GAP = 10;
const TICK_BASELINE = 4;
const X_LABEL_OFFSET = 22;

interface GridProps {
  frame: Frame;
  scale: Scale;
  unit?: string | undefined;
  dayHours?: number | undefined;
}

export function Grid({ frame, scale, unit, dayHours }: GridProps) {
  return (
    <>
      {scale.ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={frame.left}
            x2={frame.width - frame.right}
            y1={yOf(frame, scale.max, tick)}
            y2={yOf(frame, scale.max, tick)}
            stroke="var(--line)"
          />
          <text
            className="axis y"
            x={frame.left - TICK_GAP}
            y={yOf(frame, scale.max, tick) + TICK_BASELINE}
            textAnchor="end"
          >
            {tickLabel(tick, scale.max, unit, dayHours)}
          </text>
        </g>
      ))}
    </>
  );
}

export function PeriodLabels({ frame, periods }: { frame: Frame; periods: ChartPeriod[] }) {
  const shown = labelledIndexes(periods.length, frame.width - frame.left - frame.right);
  return (
    <>
      {shown.map((index, position) => (
        <text
          key={index}
          className="axis x"
          x={xOf(frame, periods.length, index)}
          y={frame.height - frame.bottom + X_LABEL_OFFSET}
          textAnchor="middle"
        >
          {periodLabel(periods[index]?.period ?? '', position === 0)}
        </text>
      ))}
    </>
  );
}
