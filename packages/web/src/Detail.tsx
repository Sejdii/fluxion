import type { Dashboard, DashboardMetric } from '@fluxion/core';
import { useState } from 'react';
import { Chart } from './chart/index.js';
import { DataTable } from './DataTable.js';
import { formatValue, PARTIAL_LABEL } from './format.js';
import { MigrationNotice, migrationStatus } from './Migration.js';
import { chartPeriodsOf, hasTotalAlongside, isTotal, nameOf } from './metrics.js';
import { describeSchedule } from './Settings.js';
import { Tiles } from './Tiles.js';

function repositoriesNote(repositories: string[]): string {
  return repositories.length > 1 ? `pooled from ${repositories.length} repositories` : (repositories[0] ?? '');
}

function Status({ dashboard, onRefresh }: { dashboard: Dashboard; onRefresh(): void }) {
  const applied = dashboard.migration ? migrationStatus(dashboard.migration) : null;
  const fetched = new Date(dashboard.fetchedAt).toLocaleTimeString('en-GB', { timeZone: 'UTC' });
  return (
    <div className="status">
      <span>{repositoriesNote(dashboard.repositories)}</span>
      <span>
        {dashboard.range.since} to {dashboard.range.until}
      </span>
      <span>{dashboard.n.toLocaleString('en-US')} merged PRs</span>
      {dashboard.workSchedule ? <span>working time: {describeSchedule(dashboard.workSchedule)}</span> : null}
      {applied ? <span>{applied}</span> : null}
      <span>fetched {fetched} UTC</span>
      <button className="link-button" onClick={onRefresh}>
        Refresh
      </button>
    </div>
  );
}

function barsLabelOf(metric: DashboardMetric): string | undefined {
  if (isTotal(metric)) return undefined;
  return hasTotalAlongside(metric) ? `Bars: total ${nameOf(metric).toLowerCase()}` : 'Bars: merged PRs (n)';
}

function Body({ metric, dashboard }: { metric: DashboardMetric; dashboard: Dashboard }) {
  const [showData, setShowData] = useState(false);
  return (
    <>
      <Tiles metric={metric} previousRange={dashboard.previousRange} lowSampleThreshold={dashboard.lowSampleThreshold} />
      <Chart kind={isTotal(metric) ? 'bars' : 'line'} periods={chartPeriodsOf(metric)} label={`${nameOf(metric)} per period`} barsLabel={barsLabelOf(metric)} format={(value) => formatValue(metric.unit, value)} />
      {showData ? <DataTable metric={metric} /> : null}
      <button className="link-button" onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'View data'}
      </button>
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
  onRefresh(): void;
}

export function Detail({ dashboard, metric, notice, onRefresh }: DetailProps) {
  return (
    <main className="detail">
      <div className="detail-head">
        <h1>{nameOf(metric)}</h1>
        {metric.unit === 'hours' && dashboard.workSchedule ? <span className="muted">working hours</span> : null}
      </div>
      {notice ? (
        <p className="notice" role="note">
          {notice}
        </p>
      ) : null}
      {dashboard.migration ? <MigrationNotice migration={dashboard.migration} /> : null}
      <Status dashboard={dashboard} onRefresh={onRefresh} />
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
