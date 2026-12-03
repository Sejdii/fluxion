import type { ChangeView } from './change.js';

interface ChangeBadgeProps {
  change: ChangeView;
  className: string;
  text: string;
}

export function ChangeBadge({ change, className, text }: ChangeBadgeProps) {
  return (
    <button type="button" className={`${className} change-${change.tone}`} aria-label={change.sentence}>
      {text}
      <span className="change-tip" aria-hidden="true">
        {change.sentence}
      </span>
    </button>
  );
}
