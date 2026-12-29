import { GroupedBars } from '#src/GroupedBars.tsx';
import type { GroupedBarsFigureProps } from '#src/types.ts';

export function GroupedBarsFigure({ variant, title, notes, aside, legend, ...bars }: GroupedBarsFigureProps) {
  return (
    <figure className={`distribution ${variant}`} aria-label={title}>
      <figcaption className="distribution-head">
        <div>
          <h2>{title}</h2>
          {notes.map((note) => (
            <p key={note} className="muted">
              {note}
            </p>
          ))}
        </div>
        {aside}
      </figcaption>
      <GroupedBars {...bars} />
      {legend}
    </figure>
  );
}
