import type { GroupMetric as DashboardMetric, GroupResult } from '@fluxion/insight';

export type DetailFacts = Pick<GroupResult, 'period' | 'n' | 'workSchedule' | 'panels' | 'emptyMessage'>;
import { useState } from 'react';
import { Chart, type PeriodSelection } from '@fluxion/chart';
import type { Range } from './query.ts';
import { switchesOf } from './chart-variants.ts';
import { DataTable } from './DataTable.tsx';
import { formatValue, PARTIAL_LABEL, partialLabelOf } from './format.ts';
import { chartPeriodsOf, hasTotalAlongside, headlineOf, helpOf, isTotal, nameOf, titleOf } from './metrics.ts';
import { MetricPanelBodies, MetricPanelFooters, selectsPeriod } from './metric-panels.tsx';
import { PanelBodies } from './panels.tsx';
import { Strip } from './Strip.tsx';
import { chartTrendOf, trendViewOf } from './trend.ts';
import { workingDayOf, type WorkingDay } from './working-day.ts';
import { AgentModeSwitch, ManageAgents, type AgentControls } from './AgentPrs.tsx';
import type { Moment } from './weekly-heatmap.ts';

interface MetricViewProps {
  metric: DashboardMetric;
  dashboard: DetailFacts;
  day: WorkingDay;
}

function HeroTrend({ metric, dashboard, day }: MetricViewProps) {
  const { text, ends, note } = trendViewOf(metric, dashboard.period, day);
  return (
    <>
      <div className="big num trend-verdict">{text}</div>
      {ends ? (
        <div className="from-to num">
          {ends.first} <b>{ends.firstValue}</b> → {ends.last} <b>{ends.lastValue}</b>
        </div>
      ) : null}
      {note ? <div className="trend-note muted">{note}</div> : null}
    </>
  );
}

function Switches({ metric, onChoose }: { metric: DashboardMetric; onChoose(id: string): void }) {
  const switches = switchesOf(metric);
  if (switches.length === 0) return null;
  return (
    <div className="switches">
      {switches.map(({ label, options }) => (
        <div key={label} className="seg" role="group" aria-label={label}>
          {options.map((option) => (
            <button key={option.id} type="button" aria-pressed={option.pressed} onClick={() => onChoose(option.id)}>
              {option.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

interface HeroProps extends MetricViewProps {
  onChoose(id: string): void;
  agents: AgentControls | undefined;
}

function Hero({ metric, dashboard, day, onChoose, agents }: HeroProps) {
  const workingHours = metric.unit === 'hours' && dashboard.workSchedule;
  return (
    <div className="hero">
      <div className="hero-title">
        <h1>{titleOf(metric)}</h1>
        <div className="muted">
          {helpOf(metric)}
          {workingHours ? <span className="working-hours"> · working hours</span> : null}
        </div>
        <Switches metric={metric} onChoose={onChoose} />
        <AgentModeSwitch metric={metric} controls={agents} />
      </div>
      <div className="hero-figure">
        <HeroTrend metric={metric} dashboard={dashboard} day={day} />
        <div className="hero-range">
          <span className="range-value num">
            {formatValue(metric.unit, headlineOf(metric, metric.singleValue), day)}
          </span>
          <span className="muted"> over the range</span>
        </div>
      </div>
    </div>
  );
}

function zoomSelectionOf(rows: DashboardMetric['rows'], onZoom: (range: Range) => void): PeriodSelection {
  const rangeOf = (first: number, last: number): Range => ({
    since: rows[first]?.since ?? '',
    until: rows[last]?.until ?? '',
  });
  return {
    describe(first, last) {
      const { since, until } = rangeOf(first, last);
      return `${since} → ${until}`;
    },
    onSelect: (first, last) => onZoom(rangeOf(first, last)),
  };
}

function valuePropsOf(unit: DashboardMetric['unit'], day: WorkingDay) {
  return {
    unit,
    dayHours: day.hours,
    partialLabel: partialLabelOf(unit),
    format: (value: number | null) => formatValue(unit, value, day),
  };
}

function Body({ metric, dashboard, day, onZoom }: MetricViewProps & Pick<DetailProps, 'onZoom'>) {
  const [showData, setShowData] = useState(false);
  const [chosenPeriod, setPeriod] = useState<string | null>(null);
  const period = metric.rows.some((row) => row.period === chosenPeriod) ? chosenPeriod : null;
  return (
    <>
      <Chart
        kind={isTotal(metric) ? 'bars' : 'line'}
        periods={chartPeriodsOf(metric)}
        label={`${nameOf(metric)} per period`}
        commentTotals={hasTotalAlongside(metric)}
        {...valuePropsOf(metric.unit, day)}
        trend={chartTrendOf(metric, dashboard.period)}
        selection={onZoom ? zoomSelectionOf(metric.rows, onZoom) : undefined}
        {...(selectsPeriod(metric)
          ? { selectedPeriod: period, onSelectPeriod: (chosen: string) => setPeriod(chosen === period ? null : chosen) }
          : {})}
      />
      <Strip metric={metric} day={day} />
      <MetricPanelBodies metric={metric} period={dashboard.period} selectedPeriod={period} day={day} />
      <button className="link-button" onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'View data'}
      </button>
      {showData ? <DataTable metric={metric} day={day} /> : null}
    </>
  );
}

function Footers({ metric }: { metric: DashboardMetric }) {
  const [moment, setMoment] = useState<Moment>('merged');
  return <MetricPanelFooters metric={metric} moment={moment} onMoment={setMoment} />;
}

function emptyText(metric: DashboardMetric, { emptyMessage }: DetailFacts, noun: string): string {
  if (emptyMessage) return emptyMessage;
  const { noCountedDays, partial } = metric.singleValue;
  if (noCountedDays) return `No counted days in this range: ${PARTIAL_LABEL}`;
  return partial ? `No ${noun} in this range, ${PARTIAL_LABEL}` : `No ${noun} in this range`;
}

interface DetailProps {
  dashboard: DetailFacts;
  metric: DashboardMetric;
  noun: string;
  onChoose?(id: string): void;
  agents?: AgentControls;
  onZoom?: ((range: Range) => void) | undefined;
}

export function Detail({ dashboard, metric, noun, onChoose = () => undefined, agents, onZoom }: DetailProps) {
  const day = workingDayOf(dashboard.workSchedule);
  return (
    <main className={`stage tone-${trendViewOf(metric, dashboard.period, day).tone}`}>
      <Hero metric={metric} dashboard={dashboard} day={day} onChoose={onChoose} agents={agents} />
      <PanelBodies panels={dashboard.panels} />
      {dashboard.n === 0 ? (
        <div className="empty">{emptyText(metric, dashboard, noun)}</div>
      ) : (
        <Body key={titleOf(metric)} metric={metric} dashboard={dashboard} day={day} onZoom={onZoom} />
      )}
      {dashboard.n > 0 ? <Footers metric={metric} /> : null}
      <ManageAgents metric={metric} controls={agents} />
    </main>
  );
}

export function Alert({ message }: { message: string }) {
  return (
    <div className="error" role="alert">
      {message}
    </div>
  );
}
