import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { ProductWeb } from '@fluxion/insight/web';
import type { KeyboardEvent, Ref } from 'react';
import { useRef } from 'react';
import { RailSkeleton } from '#src/Loading.tsx';
import type { Landing } from '#src/landing.ts';
import { Sparkline } from '@fluxion/chart';
import { formatValue } from '#src/format.ts';
import { variantNoteOf } from '#src/chart-variants.ts';
import { chartPeriodsOf, headlineOf, isTotal, titleOf } from '#src/metrics.ts';
import { trendLabelOf } from '#src/trend.ts';
import type { WorkingDay } from '#src/working-day.ts';

interface RailProps {
  metrics: DashboardMetric[];
  selectedId: string;
  onSelect(metric: DashboardMetric): void;
  loading: boolean;
  placeholders: number;
  day: WorkingDay;
  product: ProductWeb;
  landing?: Landing;
  ref?: Ref<HTMLElement>;
}

interface RowProps {
  partialLabel: string;
  metric: DashboardMetric;
  selected: boolean;
  day: WorkingDay;
  onSelect(): void;
  setRef(element: HTMLDivElement | null): void;
}

function headlineValue(metric: DashboardMetric, day: WorkingDay): string {
  return formatValue(metric.unit, headlineOf(metric, metric.singleValue), day);
}

function lowSampleNote(metric: DashboardMetric): string | null {
  return metric.singleValue.lowSample ? 'low sample' : null;
}

function partialNote(metric: DashboardMetric, partialLabel: string): string | null {
  return metric.singleValue.partial ? partialLabel : null;
}

function accessibleName(metric: DashboardMetric, day: WorkingDay, partialLabel: string): string {
  return [
    titleOf(metric),
    variantNoteOf(metric),
    headlineValue(metric, day),
    `trend ${trendLabelOf(metric).text}`,
    lowSampleNote(metric),
    partialNote(metric, partialLabel),
  ]
    .filter(Boolean)
    .join(', ');
}

function CardTrend({ metric, partialLabel }: { metric: DashboardMetric; partialLabel: string }) {
  const trend = trendLabelOf(metric);
  const notes = [variantNoteOf(metric), lowSampleNote(metric), partialNote(metric, partialLabel)]
    .filter(Boolean)
    .join(', ');
  return (
    <span className="card-foot">
      <span className={`card-trend change-${trend.tone}`}>{trend.text}</span>
      {notes ? <span className="card-note">{notes}</span> : null}
    </span>
  );
}

function RailRow({ metric, selected, day, onSelect, setRef, partialLabel }: RowProps) {
  return (
    <div
      ref={setRef}
      role="option"
      aria-selected={selected}
      aria-label={accessibleName(metric, day, partialLabel)}
      tabIndex={selected ? 0 : -1}
      className={`${selected ? 'card selected' : 'card'} tone-${trendLabelOf(metric).tone}`}
      onClick={onSelect}
    >
      <span className="card-name">{titleOf(metric)}</span>
      <span className="card-value num">{headlineValue(metric, day)}</span>
      <CardTrend metric={metric} partialLabel={partialLabel} />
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
    props.onSelect(next);
    rows.current[target]?.focus();
  };
}

export function Rail(props: RailProps) {
  const { metrics, selectedId, onSelect, loading, placeholders, day } = props;
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const onKeyDown = keyHandler(props, rows);
  return (
    <aside ref={props.ref} className="rail">
      {loading ? <RailSkeleton count={placeholders} /> : null}
      {loading || metrics.length === 0 ? null : (
        <div role="listbox" aria-label="Metrics" className="metric-list" onKeyDown={onKeyDown}>
          {metrics.map((metric, index) => (
            <RailRow
              key={metric.id}
              metric={metric}
              selected={metric.id === selectedId}
              day={day}
              partialLabel={props.product.partialLabel}
              onSelect={() => onSelect(metric)}
              setRef={(element) => {
                rows.current[index] = element;
                if (props.landing && metric.id === selectedId) props.landing.current = element;
              }}
            />
          ))}
        </div>
      )}
    </aside>
  );
}
