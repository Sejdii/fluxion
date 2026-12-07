import type { Dashboard, DashboardMetric } from '@fluxion/core';

export type DetailFacts = Pick<Dashboard, 'period' | 'n' | 'workSchedule' | 'damaged' | 'migration'>;
import { useState } from 'react';
import { Chart, Distribution } from './chart/index.js';
import { chartDistributionOf } from './distribution.js';
import { DamagedEntriesNotice } from './DamagedEntries.js';
import { DataTable } from './DataTable.js';
import { formatValue, isLinesUnit, PARTIAL_LABEL } from './format.js';
import { MigrationNotice } from './Migration.js';
import { chartPeriodsOf, hasTotalAlongside, headlineOf, helpOf, isTotal, nameOf } from './metrics.js';
import { Strip } from './Strip.js';
import { chartTrendOf, trendViewOf } from './trend.js';

function HeroTrend({ metric, dashboard }: { metric: DashboardMetric; dashboard: DetailFacts }) {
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

function Hero({ metric, dashboard }: { metric: DashboardMetric; dashboard: DetailFacts }) {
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
          <span className="range-value num">{formatValue(metric.unit, headlineOf(metric, metric.singleValue))}</span>
          <span className="muted"> over the range</span>
        </div>
      </div>
    </div>
  );
}

function WaitingDistribution({ metric }: { metric: DashboardMetric }) {
  const distribution = chartDistributionOf(metric);
  return distribution ? <Distribution {...distribution} /> : null;
}

function Body({ metric, dashboard }: { metric: DashboardMetric; dashboard: DetailFacts }) {
  const [showData, setShowData] = useState(false);
  return (
    <>
      <Chart
        kind={isTotal(metric) ? 'bars' : 'line'}
        periods={chartPeriodsOf(metric)}
        label={`${nameOf(metric)} per period`}
        commentTotals={hasTotalAlongside(metric)}
        format={(value) => formatValue(metric.unit, value)}
        unit={metric.unit}
        trend={chartTrendOf(metric, dashboard.period)}
      />
      <Strip metric={metric} />
      <WaitingDistribution metric={metric} />
      <button className="link-button" onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'View data'}
      </button>
      {showData ? <DataTable metric={metric} /> : null}
    </>
  );
}

function emptyText(metric: DashboardMetric): string {
  if (isLinesUnit(metric.unit)) return 'No commits in this range';
  const { noCountedDays, partial } = metric.singleValue;
  if (noCountedDays) return `No counted days in this range: ${PARTIAL_LABEL}`;
  return partial ? `No merged PRs in this range, ${PARTIAL_LABEL}` : 'No merged PRs in this range';
}

interface DetailProps {
  dashboard: DetailFacts;
  metric: DashboardMetric;
}

export function Detail({ dashboard, metric }: DetailProps) {
  return (
    <main className={`stage tone-${trendViewOf(metric, dashboard.period).tone}`}>
      <Hero metric={metric} dashboard={dashboard} />
      {dashboard.damaged ? <DamagedEntriesNotice damaged={dashboard.damaged} /> : null}
      {dashboard.migration ? <MigrationNotice migration={dashboard.migration} /> : null}
      {dashboard.n === 0 ? (
        <div className="empty">{emptyText(metric)}</div>
      ) : (
        <Body key={metric.id} metric={metric} dashboard={dashboard} />
      )}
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
