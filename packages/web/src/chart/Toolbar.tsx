import type { ChartKind, Layers } from './types.js';

interface ToolbarProps {
  kind: ChartKind;
  commentTotals: boolean;
  layers: Layers;
  onChange(layers: Layers): void;
  onReplay(): void;
}

function togglesOf(kind: ChartKind, commentTotals: boolean): [keyof Layers, string][] {
  if (kind === 'bars') return [];
  const always: [keyof Layers, string][] = [
    ['p90', 'p90 band'],
    ['counts', 'Merged PRs bars'],
  ];
  return commentTotals ? [...always, ['commentTotals', 'Comment total bars']] : always;
}

export function Toolbar({ kind, commentTotals, layers, onChange, onReplay }: ToolbarProps) {
  const toggles = togglesOf(kind, commentTotals);
  return (
    <div className="tools" role="group" aria-label="Chart layers">
      {toggles.length > 0 ? <span className="muted">Show</span> : null}
      {toggles.map(([key, label]) => (
        <button key={key} type="button" aria-pressed={layers[key]} onClick={() => onChange({ ...layers, [key]: !layers[key] })}>
          {label}
        </button>
      ))}
      <button type="button" className="replay" onClick={onReplay}>
        ↻ Replay
      </button>
    </div>
  );
}
