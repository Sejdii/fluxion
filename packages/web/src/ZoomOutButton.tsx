export function ZoomOutButton({ disabled, onZoomOut }: { disabled: boolean; onZoomOut(): void }) {
  return (
    <button type="button" className="zoom-out" disabled={disabled} onClick={onZoomOut}>
      <span aria-hidden="true">⤢</span>
      Zoom out
    </button>
  );
}
