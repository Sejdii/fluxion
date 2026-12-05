import { bandOf, xOf, type Frame } from './geometry.js';

interface HoverBandsProps {
  keys: string[];
  frame: Frame;
  onHover(index: number | null): void;
}

export function HoverBands({ keys, frame, onHover }: HoverBandsProps) {
  const band = bandOf(frame, keys.length);
  return keys.map((key, index) => (
    <rect
      key={key}
      className="hover"
      x={xOf(frame, keys.length, index) - band / 2}
      y={frame.top}
      width={band}
      height={frame.height - frame.top - frame.bottom}
      fill="transparent"
      onMouseEnter={() => onHover(index)}
      onMouseLeave={() => onHover(null)}
    />
  ));
}
