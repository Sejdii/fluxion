import type { Dashboard, DashboardMetric, Panel } from '@fluxion/core';

export type DetailFacts = Pick<
  Dashboard,
  'period' | 'n' | 'workSchedule' | 'damaged' | 'migration' | 'weeklyHeatmap'
> & {
  panels?: Panel[];
  emptyMessage?: string;
};
import { useState } from 'react';
import { Chart, Distribution } from './chart/index.js';
import { chartDistributionOf } from './distribution.js';
import { DamagedEntriesNotice } from './DamagedEntries.js';
import { DataTable } from './DataTable.js';
import { formatValue, PARTIAL_LABEL } from './format.js';
import { MigrationNotice } from './Migration.js';
import { chartPeriodsOf, hasTotalAlongside, headlineOf, helpOf, isTotal, nameOf } from './metrics.js';
import { Strip } from './Strip.js';
import { chartTrendOf, trendViewOf } from './trend.js';
import { workingDayOf, type WorkingDay } from './working-day.js';
import { WeeklyHeatmap } from './WeeklyHeatmap.js';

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

function Hero({ metric, dashboard, day }: MetricViewProps) {
  const workingHours = metric.unit === 'hours' && dashboard.workSchedule;
  return (
    <div className="hero">
      <div className="hero-title">
        <h1>{nameOf(metric)}</h1>
        <div className="muted">
          {helpOf(metric)}
          {workingHours ? <span className="working-hours"> · working hours</span> : null}
        </div>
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

function WaitingDistribution({ metric, day }: { metric: DashboardMetric; day: WorkingDay }) {
  const distribution = chartDistributionOf(metric, day);
  return distribution ? <Distribution {...distribution} /> : null;
}

function Body({ metric, dashboard, day }: MetricViewProps) {
  const [showData, setShowData] = useState(false);
  return (
    <>
      <Chart
        kind={isTotal(metric) ? 'bars' : 'line'}
        periods={chartPeriodsOf(metric)}
        label={`${nameOf(metric)} per period`}
        commentTotals={hasTotalAlongside(metric)}
        format={(value) => formatValue(metric.unit, value, day)}
        unit={metric.unit}
        dayHours={day.hours}
        trend={chartTrendOf(metric, dashboard.period)}
      />
      <Strip metric={metric} day={day} />
      <WaitingDistribution metric={metric} day={day} />
      <button className="link-button" onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'View data'}
      </button>
      {showData ? <DataTable metric={metric} day={day} /> : null}
    </>
  );
}

function Panels({ panels }: { panels: Panel[] }) {
  return (
    <>
      {panels.map((panel, index) => (
        <div key={index} className={`notice notice-${panel.tone}`} role="note">
          <p>{panel.text}</p>
        </div>
      ))}
    </>
  );
}

function emptyText(metric: DashboardMetric, message: string | undefined): string {
  if (message) return message;
  const { noCountedDays, partial } = metric.singleValue;
  if (noCountedDays) return `No counted days in this range: ${PARTIAL_LABEL}`;
  return partial ? `No merged PRs in this range, ${PARTIAL_LABEL}` : 'No merged PRs in this range';
}

interface DetailProps {
  dashboard: DetailFacts;
  metric: DashboardMetric;
}

export function Detail({ dashboard, metric }: DetailProps) {
  const day = workingDayOf(dashboard.workSchedule);
  return (
    <main className={`stage tone-${trendViewOf(metric, dashboard.period, day).tone}`}>
      <Hero metric={metric} dashboard={dashboard} day={day} />
      {dashboard.damaged ? <DamagedEntriesNotice damaged={dashboard.damaged} /> : null}
      {dashboard.migration ? <MigrationNotice migration={dashboard.migration} /> : null}
      {dashboard.panels ? <Panels panels={dashboard.panels} /> : null}
      {dashboard.n === 0 ? (
        <div className="empty">{emptyText(metric, dashboard.emptyMessage)}</div>
      ) : (
        <Body key={metric.id} metric={metric} dashboard={dashboard} day={day} />
      )}
      {dashboard.n > 0 && dashboard.weeklyHeatmap ? <WeeklyHeatmap heatmap={dashboard.weeklyHeatmap} /> : null}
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
