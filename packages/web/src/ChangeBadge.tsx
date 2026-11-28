import type { ChangeView } from './change.js';

export function ChangeBadge({ change }: { change: ChangeView }) {
  return (
    <button type="button" className={`change change-${change.tone}`} aria-label={change.sentence}>
      <span aria-hidden="true">{change.text}</span>
      <span className="change-tip" aria-hidden="true">
        {change.sentence}
      </span>
    </button>
  );
}
