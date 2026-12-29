import { useId, type Ref } from 'react';
import type { Cursor } from '#src/useCursor.ts';

const INSTRUCTIONS =
  'Left and right arrows, Home and End move between periods. ' +
  'Shift with the arrows selects periods. Enter zooms to the selection. Escape clears it.';

interface CursorLayerProps {
  label: string;
  cursor: Cursor;
  layerRef?: Ref<HTMLDivElement> | undefined;
}

export function CursorLayer({ label, cursor, layerRef }: CursorLayerProps) {
  const instructions = useId();
  return (
    <>
      <div
        ref={layerRef}
        className="chart-cursor"
        role="application"
        aria-label={`${label}, choose periods`}
        aria-describedby={instructions}
        tabIndex={0}
        onFocus={cursor.focus}
        onBlur={cursor.blur}
        onKeyDown={cursor.press}
      />
      <span id={instructions} className="sr-only">
        {INSTRUCTIONS}
      </span>
      <span className="sr-only" aria-live="polite">
        <span key={cursor.said.count}>{cursor.said.text}</span>
      </span>
    </>
  );
}

export function KeyHint() {
  return (
    <div className="chart-keys" aria-hidden="true">
      ← → move · Shift + ← → select · Enter zoom · Esc clear
    </div>
  );
}
