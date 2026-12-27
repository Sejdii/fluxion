import type { ChartKind, Layers } from '#src/types.ts';

interface ToolbarProps {
  kind: ChartKind;
  commentTotals: boolean;
  trend: boolean;
  layers: Layers;
  onChange(layers: Layers): void;
  onReplay(): void;
}

const TREND_TOGGLES: [keyof Layers, string][] = [
  ['ends', 'Start → end'],
  ['arrow', 'Direction arrow'],
  ['smoothed', 'Smoothed line'],
  ['steps', 'Quarter steps'],
];

function seriesTogglesOf(kind: ChartKind, commentTotals: boolean): [keyof Layers, string][] {
  if (kind === 'bars') return [];
  const always: [keyof Layers, string][] = [
    ['p90', 'p90 band'],
    ['counts', 'Merged PRs bars'],
  ];
  return commentTotals ? [...always, ['commentTotals', 'Comment total bars']] : always;
}

function togglesOf(kind: ChartKind, commentTotals: boolean, trend: boolean): [keyof Layers, string][] {
  return [...(trend ? TREND_TOGGLES : []), ...seriesTogglesOf(kind, commentTotals)];
}

export function Toolbar({ kind, commentTotals, trend, layers, onChange, onReplay }: ToolbarProps) {
  const toggles = togglesOf(kind, commentTotals, trend);
  return (
    <div className="tools" role="group" aria-label="Chart layers">
      {toggles.length > 0 ? <span className="muted">Show</span> : null}
      {toggles.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={layers[key]}
          onClick={() => onChange({ ...layers, [key]: !layers[key] })}
        >
          {label}
        </button>
      ))}
      <button type="button" className="replay" onClick={onReplay}>
        ↻ Replay
      </button>
    </div>
  );
}
