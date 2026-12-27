import { bandOf, xOf, type Frame } from '#src/geometry.ts';
import type { Span } from '#src/useDragSelection.ts';

const LABEL_HALF_WIDTH = 90;
const LABEL_GAP = 12;

interface SelectionProps {
  span: Span;
  count: number;
  frame: Frame;
  label: string;
}

export function SelectionHighlight({ span, count, frame, label }: SelectionProps) {
  const band = bandOf(frame, count);
  const x = xOf(frame, count, span.first) - band / 2;
  const width = band * (span.last - span.first + 1);
  const rightmost = frame.width - frame.right - LABEL_HALF_WIDTH;
  return (
    <g className="selection">
      <rect
        className="selection-area"
        x={x}
        y={frame.top}
        width={width}
        height={frame.height - frame.top - frame.bottom}
      />
      <text
        className="selection-label"
        x={Math.min(Math.max(x + width / 2, frame.left + LABEL_HALF_WIDTH), rightmost)}
        y={frame.top - LABEL_GAP}
        textAnchor="middle"
      >
        {label}
      </text>
    </g>
  );
}
