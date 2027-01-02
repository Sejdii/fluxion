import type { Ref } from 'react';
import { useShortcut } from '#src/useShortcut.ts';

const SHORTCUT = '[';

interface RailToggleProps {
  hidden: boolean;
  onToggle(): void;
  ref: Ref<HTMLButtonElement>;
}

export function RailToggle({ hidden, onToggle, ref }: RailToggleProps) {
  useShortcut(SHORTCUT, onToggle);
  const name = hidden ? 'Show metrics' : 'Hide metrics';
  return (
    <button
      ref={ref}
      type="button"
      className="rail-toggle"
      aria-label={name}
      aria-keyshortcuts={SHORTCUT}
      title={`${name} ( ${SHORTCUT} )`}
      onClick={onToggle}
    >
      <span aria-hidden="true">{hidden ? '»' : '«'}</span>
    </button>
  );
}
