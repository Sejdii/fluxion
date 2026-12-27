import { bandOf, xOf, type Frame } from '#src/geometry.ts';

interface HoverBandsProps {
  keys: string[];
  frame: Frame;
  onHover(index: number | null): void;
  selected?: string | null | undefined;
  onSelect?: ((key: string) => void) | undefined;
}

export function HoverBands({ keys, frame, onHover, selected, onSelect }: HoverBandsProps) {
  const band = bandOf(frame, keys.length);
  return keys.map((key, index) => (
    <rect
      key={key}
      className={key === selected ? 'hover selected' : 'hover'}
      x={xOf(frame, keys.length, index) - band / 2}
      y={frame.top}
      width={band}
      height={frame.height - frame.top - frame.bottom}
      fill="transparent"
      {...(onSelect
        ? {
            role: 'button',
            'aria-label': `Show ${key}`,
            'aria-pressed': key === selected,
            onClick: () => onSelect(key),
          }
        : {})}
      onMouseEnter={() => onHover(index)}
      onMouseLeave={() => onHover(null)}
    />
  ));
}
