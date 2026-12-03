import type { DashboardMetric } from '@fluxion/core';
import type { KeyboardEvent } from 'react';
import { useRef } from 'react';
import { RailSkeleton } from './Loading.js';
import { Sparkline } from './chart/index.js';
import { headlineLabelOf } from './change.js';
import { formatValue, PARTIAL_LABEL } from './format.js';
import { chartPeriodsOf, headlineOf, isTotal, nameOf } from './metrics.js';

interface RailProps {
  metrics: DashboardMetric[];
  selectedId: string;
  onSelect(id: string): void;
  loading: boolean;
}

interface RowProps {
  metric: DashboardMetric;
  selected: boolean;
  onSelect(): void;
  setRef(element: HTMLDivElement | null): void;
}

function headlineValue(metric: DashboardMetric): string {
  return formatValue(metric.unit, headlineOf(metric, metric.tiles.current));
}

function headlineChange(metric: DashboardMetric) {
  return headlineLabelOf(isTotal(metric) ? 'total' : 'median', metric);
}

function lowSampleNote(metric: DashboardMetric): string | null {
  return metric.tiles.current.lowSample ? 'low sample' : null;
}

function partialNote(metric: DashboardMetric): string | null {
  return metric.tiles.current.partial ? PARTIAL_LABEL : null;
}

function accessibleName(metric: DashboardMetric): string {
  const change = headlineChange(metric);
  const note = change ? change.short : lowSampleNote(metric);
  return [nameOf(metric), headlineValue(metric), note, partialNote(metric)].filter(Boolean).join(', ');
}

function CardChange({ metric }: { metric: DashboardMetric }) {
  const change = headlineChange(metric);
  const notes = [change ? null : lowSampleNote(metric), partialNote(metric)].filter(Boolean).join(', ');
  return (
    <span className="card-foot">
      {change ? <span className={`card-change change-${change.tone}`}>{change.text}</span> : null}
      {notes ? <span className="card-note">{notes}</span> : null}
    </span>
  );
}

function RailRow({ metric, selected, onSelect, setRef }: RowProps) {
  return (
    <div ref={setRef} role="option" aria-selected={selected} aria-label={accessibleName(metric)} tabIndex={selected ? 0 : -1} className={selected ? 'card selected' : 'card'} onClick={onSelect}>
      <span className="card-name">{nameOf(metric)}</span>
      <span className="card-value num">{headlineValue(metric)}</span>
      <CardChange metric={metric} />
      <Sparkline kind={isTotal(metric) ? 'bars' : 'line'} periods={chartPeriodsOf(metric)} />
    </div>
  );
}

function targetIndex(key: string, current: number, last: number): number | null {
  if (key === 'ArrowDown') return Math.min(current + 1, last);
  if (key === 'ArrowUp') return Math.max(current - 1, 0);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

function keyHandler(props: RailProps, rows: { current: (HTMLDivElement | null)[] }) {
  return (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = props.metrics.findIndex((metric) => metric.id === props.selectedId);
    const target = targetIndex(event.key, current, props.metrics.length - 1);
    const next = target === null ? undefined : props.metrics[target];
    if (target === null || !next) return;
    event.preventDefault();
    props.onSelect(next.id);
    rows.current[target]?.focus();
  };
}

export function Rail(props: RailProps) {
  const { metrics, selectedId, onSelect, loading } = props;
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const onKeyDown = keyHandler(props, rows);
  return (
    <aside className="rail">
      {loading ? <RailSkeleton /> : null}
      {loading || metrics.length === 0 ? null : (
        <div role="listbox" aria-label="Metrics" className="metric-list" onKeyDown={onKeyDown}>
          {metrics.map((metric, index) => (
            <RailRow
              key={metric.id}
              metric={metric}
              selected={metric.id === selectedId}
              onSelect={() => onSelect(metric.id)}
              setRef={(element) => {
                rows.current[index] = element;
              }}
            />
          ))}
        </div>
      )}
    </aside>
  );
}
