interface ZoomPillProps {
  disabled: boolean;
  onZoomOut(): void;
  onKeepRange(): void;
}

function focusSelectedMetric(from: HTMLElement): void {
  from.closest('.app')?.querySelector<HTMLElement>('.metric-list [aria-selected="true"]')?.focus();
}

export function ZoomPill({ disabled, onZoomOut, onKeepRange }: ZoomPillProps) {
  return (
    <div className="zoom-pill">
      <button type="button" className="zoom-out" disabled={disabled} onClick={onZoomOut}>
        <span aria-hidden="true">⤢</span>
        Zoom out
      </button>
      <button
        type="button"
        className="keep-range"
        aria-label="Keep this range"
        title="Keep this range"
        disabled={disabled}
        onClick={(event) => {
          focusSelectedMetric(event.currentTarget);
          onKeepRange();
        }}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
