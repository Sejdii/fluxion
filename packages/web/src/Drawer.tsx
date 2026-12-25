import { useEffect, type ReactNode } from 'react';

interface DrawerProps {
  label: string;
  onClose(): void;
  children: ReactNode;
}

export function Drawer({ label, onClose, children }: DrawerProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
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
