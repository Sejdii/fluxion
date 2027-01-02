import type { GroupMetric as DashboardMetric, GroupResult } from '@fluxion/insight';

export type DetailFacts = Pick<GroupResult, 'period' | 'n' | 'workSchedule' | 'dayHours' | 'panels' | 'emptyMessage'>;
import { countedTimeWording } from '#src/ScheduleSummary.tsx';
import type { ProductWeb } from '@fluxion/insight/web';
import { useState, type Ref } from 'react';
import { Chart, type PeriodSelection } from '@fluxion/chart';
import type { Range } from '#src/query.ts';
import { switchesOf } from '#src/chart-variants.ts';
import { DataTable } from '#src/DataTable.tsx';
import { formatValue } from '#src/format.ts';
import { chartPeriodsOf, hasTotalAlongside, headlineOf, helpOf, isTotal, nameOf, titleOf } from '#src/metrics.ts';
import { MetricPanelBodies, MetricPanelFooters, selectsPeriod } from '#src/metric-panels.tsx';
import { PanelBodies } from '#src/panels.tsx';
import { Strip } from '#src/Strip.tsx';
import { chartTrendOf, trendViewOf } from '#src/trend.ts';
import { workingDayOf, type WorkingDay } from '#src/working-day.ts';
import { AgentModeSwitch, ManageAgents, type AgentControls } from '#src/AgentPrs.tsx';
import { viewDrawerOf } from '#src/view-drawer.ts';
import {
  breakdownOf,
  BreakdownSwitch,
  BreakdownTable,
  stackedPeriodsOf,
  useBreakdownSelection,
  type Breakdown,
} from '#src/repository-breakdown.tsx';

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
  rangeLabel: string | undefined;
  breakdownChoice: BreakdownChoice;
}

export interface BreakdownChoice {
  byRepository: boolean;
  onChange(byRepository: boolean): void;
}

function Hero({ metric, dashboard, day, onChoose, agents, rangeLabel = 'over the range', breakdownChoice }: HeroProps) {
  const workingHours = metric.unit === 'hours' ? dashboard.workSchedule : undefined;
  return (
    <div className="hero">
      <div className="hero-title">
        <h1>{titleOf(metric)}</h1>
        <div className="muted">
          {helpOf(metric)}
          {workingHours ? <span className="working-hours"> · {countedTimeWording(workingHours).hoursNote}</span> : null}
        </div>
        {breakdownOf(metric) ? <BreakdownSwitch {...breakdownChoice} /> : null}
        <Switches metric={metric} onChoose={onChoose} />
        <AgentModeSwitch metric={metric} controls={agents} />
      </div>
      <div className="hero-figure">
        <HeroTrend metric={metric} dashboard={dashboard} day={day} />
        <div className="hero-range">
          <span className="range-value num">
            {formatValue(metric.unit, headlineOf(metric, metric.singleValue), day)}
          </span>
          <span className="muted"> {rangeLabel}</span>
        </div>
      </div>
    </div>
  );
}

type Zoom = (range: Range, byKeyboard: boolean) => void;

function zoomSelectionOf(rows: DashboardMetric['rows'], onZoom: Zoom): PeriodSelection {
  const rangeOf = (first: number, last: number): Range => ({
    since: rows[first]?.since ?? '',
    until: rows[last]?.until ?? '',
  });
  return {
    describe(first, last) {
      const { since, until } = rangeOf(first, last);
      return `${since} → ${until}`;
    },
    speak(first, last) {
      const { since, until } = rangeOf(first, last);
      return `${since} to ${until}`;
    },
    onSelect: (first, last, byKeyboard) => onZoom(rangeOf(first, last), byKeyboard),
  };
}

function valuePropsOf(unit: DashboardMetric['unit'], day: WorkingDay, partialLabel: string) {
  return {
    unit,
    dayHours: day.hours,
    partialLabel,
    format: (value: number | null) => formatValue(unit, value, day),
  };
}

type BodyProps = MetricViewProps &
  Pick<DetailProps, 'onZoom' | 'product' | 'chartLanding'> & { breakdown: Breakdown | undefined };

interface PeriodChartProps extends BodyProps {
  selectedPeriod: string | null;
  onSelectPeriod(period: string): void;
}

function PeriodChart(props: PeriodChartProps) {
  const { metric, dashboard, day, onZoom, product, chartLanding, breakdown, selectedPeriod, onSelectPeriod } = props;
  const periods = chartPeriodsOf(metric, viewDrawerOf(product, metric));
  const picked = useBreakdownSelection(breakdown);
  return (
    <div className={breakdown ? 'ledger' : 'unsplit'}>
      <Chart
        kind={isTotal(metric) ? 'bars' : 'line'}
        periods={breakdown ? stackedPeriodsOf(periods, metric, breakdown, picked.isolated) : periods}
        tooltip={!breakdown}
        onReadPeriod={picked.setReadPeriod}
        label={`${nameOf(metric)} per period`}
        commentTotals={hasTotalAlongside(metric)}
        {...valuePropsOf(metric.unit, day, product.partialLabel)}
        trend={chartTrendOf(metric, dashboard.period)}
        selection={onZoom ? zoomSelectionOf(metric.rows, onZoom) : undefined}
        cursorRef={chartLanding}
        {...(selectsPeriod(product, metric) ? { selectedPeriod, onSelectPeriod } : {})}
      />
      {breakdown ? <BreakdownTable {...{ metric, breakdown, day }} selection={picked} /> : null}
    </div>
  );
}

function Body({ metric, dashboard, day, onZoom, product, chartLanding, breakdown }: BodyProps) {
  const [showData, setShowData] = useState(false);
  const [chosenPeriod, setPeriod] = useState<string | null>(null);
  const period = metric.rows.some((row) => row.period === chosenPeriod) ? chosenPeriod : null;
  return (
    <>
      <PeriodChart
        {...{ metric, dashboard, day, onZoom, product, chartLanding, breakdown }}
        selectedPeriod={period}
        onSelectPeriod={(chosen) => setPeriod(chosen === period ? null : chosen)}
      />
      <Strip metric={metric} day={day} product={product} />
      <MetricPanelBodies {...{ metric, day, product }} period={dashboard.period} selectedPeriod={period} />
      <button className="link-button" onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'View data'}
      </button>
      {showData ? <DataTable {...{ metric, day, product, breakdown }} /> : null}
    </>
  );
}

function Footers({ metric, product }: { metric: DashboardMetric; product: ProductWeb }) {
  const [choice, setChoice] = useState<string>();
  return <MetricPanelFooters metric={metric} product={product} choice={choice} onChoose={setChoice} />;
}

type EmptyWording = { noun: string; partialLabel: string };

function emptyText(metric: DashboardMetric, { emptyMessage }: DetailFacts, { noun, partialLabel }: EmptyWording) {
  if (emptyMessage) return emptyMessage;
  const { noCountedDays, partial } = metric.singleValue;
  if (noCountedDays) return `No counted days in this range: ${partialLabel}`;
  return partial ? `No ${noun} in this range, ${partialLabel}` : `No ${noun} in this range`;
}

interface DetailProps {
  dashboard: DetailFacts;
  metric: DashboardMetric;
  noun: string;
  product: ProductWeb;
  onChoose?(id: string): void;
  agents?: AgentControls;
  onZoom?: Zoom | undefined;
  chartLanding?: Ref<HTMLDivElement> | undefined;
  breakdownChoice?: BreakdownChoice;
}

const ALWAYS_POOLED: BreakdownChoice = { byRepository: false, onChange: () => undefined };

export function Detail(props: DetailProps) {
  const { dashboard, metric, noun, product, onChoose = () => undefined, agents, ...rest } = props;
  const { breakdownChoice = ALWAYS_POOLED, ...zooming } = rest;
  const breakdown = breakdownChoice.byRepository ? breakdownOf(metric) : undefined;
  const day = workingDayOf(dashboard, product.unitDecimals);
  const view = viewDrawerOf(product, metric);
  const empty = dashboard.n === 0 && !view?.standsWithoutItems?.(metric);
  return (
    <main className={`stage tone-${trendViewOf(metric, dashboard.period, day).tone}`}>
      <Hero
        metric={metric}
        dashboard={dashboard}
        day={day}
        onChoose={onChoose}
        agents={agents}
        rangeLabel={view?.rangeLabel}
        breakdownChoice={breakdownChoice}
      />
      <PanelBodies panels={dashboard.panels} product={product} />
      {empty ? (
        <div className="empty">{emptyText(metric, dashboard, { noun, partialLabel: product.partialLabel })}</div>
      ) : (
        <Body key={titleOf(metric)} {...{ metric, dashboard, day, product, breakdown }} {...zooming} />
      )}
      {dashboard.n > 0 ? <Footers metric={metric} product={product} /> : null}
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
