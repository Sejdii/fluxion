import { bandOf, xOf, type Frame } from '#src/geometry.ts';

interface HoverBandsProps {
  keys: string[];
  frame: Frame;
  onHover(index: number | null): void;
  selected?: string | null | undefined;
  cursor?: number | null | undefined;
  onSelect?: ((key: string) => void) | undefined;
}

function classOf(selected: boolean, atCursor: boolean): string {
  return ['hover', ...(selected ? ['selected'] : []), ...(atCursor ? ['cursor'] : [])].join(' ');
}

export function HoverBands({ keys, frame, onHover, selected, cursor, onSelect }: HoverBandsProps) {
  const band = bandOf(frame, keys.length);
  return keys.map((key, index) => (
    <rect
      key={key}
      className={classOf(key === selected, index === cursor)}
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
