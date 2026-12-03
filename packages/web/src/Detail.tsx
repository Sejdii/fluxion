import type { Dashboard, DashboardMetric } from '@fluxion/core';
import { useState } from 'react';
import { changeViewOf } from './change.js';
import { ChangeBadge } from './ChangeBadge.js';
import { Chart } from './chart/index.js';
import { DataTable } from './DataTable.js';
import { formatValue, PARTIAL_LABEL } from './format.js';
import { MigrationNotice } from './Migration.js';
import { chartPeriodsOf, hasTotalAlongside, headlineOf, helpOf, isTotal, nameOf } from './metrics.js';
import { Strip } from './Strip.js';
import { chartTrendOf, trendViewOf } from './trend.js';

function HeroChange({ metric, dashboard }: { metric: DashboardMetric; dashboard: Dashboard }) {
  const change = changeViewOf(isTotal(metric) ? 'total' : 'median', { metric, previousRange: dashboard.previousRange, lowSampleThreshold: dashboard.lowSampleThreshold });
  return <ChangeBadge change={change} className="hero-change" text={change.short ?? 'no comparison'} />;
}

function HeroTrend({ metric, dashboard }: { metric: DashboardMetric; dashboard: Dashboard }) {
  const { text, ends, note } = trendViewOf(metric, dashboard.period);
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

function Hero({ metric, dashboard }: { metric: DashboardMetric; dashboard: Dashboard }) {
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
        <HeroTrend metric={metric} dashboard={dashboard} />
        <div className="hero-range">
          <span className="range-value num">{formatValue(metric.unit, headlineOf(metric, metric.tiles.current))}</span>
          <span className="muted"> over the range · </span>
          <HeroChange metric={metric} dashboard={dashboard} />
        </div>
      </div>
    </div>
  );
}

function Body({ metric, dashboard }: { metric: DashboardMetric; dashboard: Dashboard }) {
  const [showData, setShowData] = useState(false);
  return (
    <>
      <Chart kind={isTotal(metric) ? 'bars' : 'line'} periods={chartPeriodsOf(metric)} label={`${nameOf(metric)} per period`} commentTotals={hasTotalAlongside(metric)} format={(value) => formatValue(metric.unit, value)} unit={metric.unit} trend={chartTrendOf(metric, dashboard.period)} />
      <Strip metric={metric} previousRange={dashboard.previousRange} lowSampleThreshold={dashboard.lowSampleThreshold} />
      <button className="link-button" onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'View data'}
      </button>
      {showData ? <DataTable metric={metric} /> : null}
    </>
  );
}

function emptyText(metric: DashboardMetric): string {
  const { noCountedDays, partial } = metric.tiles.current;
  if (noCountedDays) return `No counted days in this range: ${PARTIAL_LABEL}`;
  return partial ? `No merged PRs in this range, ${PARTIAL_LABEL}` : 'No merged PRs in this range';
}

interface DetailProps {
  dashboard: Dashboard;
  metric: DashboardMetric;
  notice: string | null;
}

export function Detail({ dashboard, metric, notice }: DetailProps) {
  return (
    <main className={`stage tone-${trendViewOf(metric, dashboard.period).tone}`}>
      <Hero metric={metric} dashboard={dashboard} />
      {notice ? (
        <p className="notice" role="note">
          {notice}
        </p>
      ) : null}
      {dashboard.migration ? <MigrationNotice migration={dashboard.migration} /> : null}
      {dashboard.n === 0 ? <div className="empty">{emptyText(metric)}</div> : <Body key={metric.id} metric={metric} dashboard={dashboard} />}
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
