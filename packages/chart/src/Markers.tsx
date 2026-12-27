import { xOf, type Frame } from '#src/geometry.ts';
import type { ChartPeriod } from '#src/types.ts';

interface MarkersProps {
  periods: ChartPeriod[];
  frame: Frame;
}

export function PartialShades({ periods, frame }: MarkersProps) {
  const band = (frame.width - frame.left - frame.right) / periods.length;
  return (
    <>
      {periods.map((period, index) =>
        period.partial ? (
          <rect
            key={period.period}
            className="partial-period"
            x={xOf(frame, periods.length, index) - band / 2}
            y={frame.top}
            width={band}
            height={frame.height - frame.top - frame.bottom}
            fill="var(--line)"
            fillOpacity={0.5}
          />
        ) : null,
      )}
    </>
  );
}
