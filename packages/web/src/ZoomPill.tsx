interface ZoomPillProps {
  disabled: boolean;
  onZoomOut(byKeyboard: boolean): void;
  onKeepRange(): void;
}

export function ZoomPill({ disabled, onZoomOut, onKeepRange }: ZoomPillProps) {
  return (
    <div className="zoom-pill">
      <button type="button" className="zoom-out" disabled={disabled} onClick={(event) => onZoomOut(event.detail === 0)}>
        <span aria-hidden="true">⤢</span>
        Zoom out
      </button>
      <button
        type="button"
        className="keep-range"
        aria-label="Keep this range"
        title="Keep this range"
        disabled={disabled}
        onClick={onKeepRange}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
