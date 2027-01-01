import type { ReactNode } from 'react';
import { useEscape } from '#src/useEscape.ts';

interface DrawerProps {
  label: string;
  onClose(): void;
  children: ReactNode;
}

export function Drawer({ label, onClose, children }: DrawerProps) {
  useEscape(onClose);
  return (
    <>
      <div className="scrim" data-testid="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={label}>
        <button type="button" className="link-button drawer-close" onClick={onClose} aria-label="Close" autoFocus>
          ✕
        </button>
        {children}
      </aside>
    </>
  );
}
